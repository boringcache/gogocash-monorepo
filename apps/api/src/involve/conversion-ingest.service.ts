import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Conversion } from 'src/withdraw/schemas/conversion.schema';
import { Offer } from 'src/offer/schemas/offer.schema';
import {
  enrichConversionWithUserId,
  isGuestAffSub,
  parseUserIdFromAffSub1,
} from 'src/withdraw/conversion-user-id.util';
import { AnalyticsService } from 'src/analytics/analytics.service';
import { amountBand } from '@gogocash/analytics-schema';
import { NotificationService } from 'src/notification/notification.service';
import {
  firstQueryValue,
  InvolvePostbackQuery,
  mapPostbackQueryToConversion,
  normalizeConversionStatus,
  sanitizePostbackQuery,
} from './involve-postback.mapper';
import {
  ConversionLifecycleOptions,
  QuestConversionLifecycleService,
} from 'src/quest-task-engine/conversion-lifecycle.service';
import { Deeplink, XTRA_CLICK_SOURCE } from './schemas/deeplink.schema';
import {
  applyAttributionQuarantine,
  UNATTRIBUTED_GUEST_REASON,
  UNATTRIBUTED_LINK_REASON,
  UNMATCHED_ATTRIBUTION_REASON,
} from './postback-attribution';
import { ANALYTICS_SYSTEM_DISTINCT_ID } from 'src/withdraw/withdraw-analytics';

@Injectable()
export class ConversionIngestService {
  constructor(
    @InjectModel(Conversion.name)
    private readonly conversionModel: Model<Conversion>,
    @InjectModel(Offer.name) private readonly offerModel: Model<Offer>,
    @InjectModel(Deeplink.name)
    private readonly deeplinkModel: Model<Deeplink>,
    @Optional()
    private readonly lifecycleService?: QuestConversionLifecycleService,
    @Optional()
    private readonly analytics?: AnalyticsService,
    @Optional()
    private readonly notifications?: NotificationService,
  ) {}

  async resolveMerchantId(offerId: number): Promise<number> {
    const offer = await this.offerModel
      .findOne({ offer_id: offerId, source: 'involve' })
      .select('merchant_id')
      .lean();
    return offer?.merchant_id ?? 0;
  }

  /**
   * True when we actually minted a tracking link for this (user, offer).
   *
   * `source` must be matched as "'involve' OR absent": rows minted before the
   * `source` field was introduced (commit c6524b0d, 2026-07-13) have no
   * `source` key at all, and a plain equality predicate does not match a
   * missing field. Those legacy rows are still served live (see
   * `InvolveService.findLegacyGeneralDestination`), so excluding them here
   * would quarantine real conversions as forgeries. Same predicate shape as
   * `findLegacyGeneralDestination` (`involve.service.ts`).
   *
   * This is an **unindexed** lookup on the postback ingest path: the only
   * index that touches `(source, user_id, offer_id)` is
   * `affiliate_destination_identity_unique_v1`, but that index carries a
   * `partialFilterExpression` on `destination_hash` and `source` (see
   * `deeplink.schema.ts`) that this query's predicate does not satisfy —
   * Mongo cannot use a partial index unless the query is provably confined to
   * the indexed subset, and the `source: { $exists: false }` branch above
   * falls outside it. So every call here collection-scans `deeplinks`. Adding
   * an index is out of scope for this task (schemas here have
   * `autoIndex: false` and index creation is a separate, controlled
   * migration) — a follow-up should add a dedicated `(user_id, offer_id)`
   * index once this scan is proven to be a hot-path cost in practice.
   *
   * HOW HOT: `POSTBACK_RATE_LIMIT` (involve.controller.ts) permits 600 req/min
   * per edge IP, so until that index lands this method is the reason a leaked
   * postback token is a database-amplification lever, not just a
   * forged-attribution one. The two numbers were sized in separate tasks;
   * change one and check the other.
   */
  async hasIssuedMint(userId: string, offerId: number): Promise<boolean> {
    const found = await this.deeplinkModel.exists({
      $or: [
        { source: 'involve' },
        { source: { $exists: false } },
        { source: XTRA_CLICK_SOURCE },
      ],
      user_id: new Types.ObjectId(userId),
      offer_id: offerId,
    });
    return found !== null;
  }

  async upsertFromPostback(
    query: InvolvePostbackQuery | Record<string, unknown>,
  ): Promise<'upserted' | 'skipped'> {
    const sanitized =
      typeof query === 'object' && query !== null && !Array.isArray(query)
        ? sanitizePostbackQuery(query as Record<string, unknown>)
        : {};
    const offerIdRaw = firstQueryValue(sanitized, 'offer_id');
    let merchantId = 0;
    if (offerIdRaw) {
      const offerId = Number.parseInt(offerIdRaw, 10);
      if (!Number.isNaN(offerId)) {
        merchantId = await this.resolveMerchantId(offerId);
      }
    }

    const payload = mapPostbackQueryToConversion(sanitized, merchantId);
    if (!payload) {
      return 'skipped';
    }

    const affSub = firstQueryValue(sanitized, 'aff_sub', 'aff_sub1');
    const claimedUserId = parseUserIdFromAffSub1(affSub);
    const matched =
      claimedUserId !== null &&
      typeof payload.offer_id === 'number' &&
      (await this.hasIssuedMint(claimedUserId, payload.offer_id));
    // Three distinct triage buckets, all unattributable but not equally
    // interesting: an explicit guest sentinel is expected anonymous traffic; no
    // parsable user is the hand-pasted-link signature; a parsable user with no
    // mint is the forgery/mismatch signature.
    const guarded = applyAttributionQuarantine(
      payload,
      matched,
      claimedUserId === null
        ? isGuestAffSub(affSub)
          ? UNATTRIBUTED_GUEST_REASON
          : UNATTRIBUTED_LINK_REASON
        : UNMATCHED_ATTRIBUTION_REASON,
    );

    await this.upsertConversion(guarded, {
      adapter: 'postback',
      authoritative: false,
    });

    this.captureConversionRecorded(sanitized, guarded);
    // `guarded`, NEVER `payload` — load-bearing, do not "simplify" back. When
    // attribution fails, `guarded.conversion_status` is 'quarantined', which
    // fails notifyCashbackTracked's `pending` gate and suppresses the email.
    // Passing the pre-quarantine `payload` would let anyone holding the
    // postback token mail an arbitrary user a fake "we tracked your purchase"
    // for a purchase that never happened. When attribution succeeds,
    // applyAttributionQuarantine returns `payload` unchanged, so the accepted
    // path is identical either way.
    await this.notifyCashbackTracked(guarded);

    return 'upserted';
  }

  /**
   * "We tracked your purchase" email.
   *
   * Wired to the POSTBACK path only — never to `upsertConversion`, which is also
   * the authoritative-pull/cron reconciliation path. A backfill pass there would
   * email every member with a historical pending row, all at once, about
   * purchases they made months ago. A postback IS the live tracking moment.
   *
   * Gated on `pending` because `cashback.confirmed` owns the approved
   * transition: telling a member "it becomes withdrawable once the store
   * confirms" about a row that is already confirmed misstates where their money
   * is. Repeat postbacks for the same pending conversion are harmless — the
   * conversion id is the occurrence identity, so the delivery ledger fences them.
   */
  private async notifyCashbackTracked(
    payload: Record<string, unknown>,
  ): Promise<void> {
    if (!this.notifications) return;
    if (String(payload.conversion_status ?? '').toLowerCase() !== 'pending') {
      return;
    }
    const userId = parseUserIdFromAffSub1(
      typeof payload.aff_sub1 === 'string' ? payload.aff_sub1 : undefined,
    );
    if (!userId) return;

    const payout = Number(payload.payout ?? 0);
    try {
      await this.notifications.dispatch({
        userId,
        event: 'cashback.tracked',
        // Namespaced so a future provider's conversion id cannot collide with
        // Involve's in the shared delivery ledger.
        occurrenceId: `involve:conversion:${String(payload.conversion_id ?? '')}`,
        vars: {
          amount: Number.isFinite(payout) ? payout.toFixed(2) : '',
          currency: String(payload.currency ?? ''),
          merchant: String(payload.offer_name ?? ''),
          reference: String(payload.conversion_id ?? ''),
        },
      });
    } catch {
      // Involve retries any non-2xx postback. A mail outage must not push us
      // into a re-ingest loop over a conversion we already stored.
    }
  }

  /**
   * PDPA-safe conversion event. Emitted when a postback is accepted (mapped and
   * upserted). Carries only source/status/offer + a coarse payout band and a
   * has_user boolean — never the raw aff_sub, sale amount, or payout value.
   *
   * When aff_sub is unresolvable, emit `conversion_orphaned` under the shared
   * system distinct id instead — never mint a synthetic per-conversion person.
   */
  private captureConversionRecorded(
    sanitized: InvolvePostbackQuery,
    payload: Record<string, unknown>,
  ): void {
    if (!this.analytics) return;
    const affSub = firstQueryValue(sanitized, 'aff_sub', 'aff_sub1');
    const userId = parseUserIdFromAffSub1(affSub);
    if (userId === null) {
      const reason =
        typeof payload.flag_reason === 'string' && payload.flag_reason
          ? payload.flag_reason
          : isGuestAffSub(affSub)
            ? UNATTRIBUTED_GUEST_REASON
            : UNATTRIBUTED_LINK_REASON;
      void this.analytics.capture(
        'conversion_orphaned',
        {
          requestDistinctId: ANALYTICS_SYSTEM_DISTINCT_ID,
          platform: 'api',
        },
        {
          network: 'involve',
          reason,
        },
      );
      return;
    }
    void this.analytics.capture(
      'conversion_recorded',
      { userId, platform: 'api' },
      {
        source: 'involve',
        status: String(payload.conversion_status ?? 'unknown'),
        offer_id:
          typeof payload.offer_id === 'string' ||
          typeof payload.offer_id === 'number'
            ? payload.offer_id
            : undefined,
        amount_band: amountBand(
          typeof payload.payout === 'number' ? payload.payout : undefined,
        ),
        has_user: true,
      },
    );
  }

  /**
   * Authoritative-pull / cron path. Emits `conversion_recorded` only when the
   * lifecycle actually applied a write (not duplicate/stale/quarantine abort).
   */
  private captureAuthoritativeConversionRecorded(
    payload: Record<string, unknown>,
    applied: boolean,
  ): void {
    if (!this.analytics || !applied) return;
    const affSub =
      typeof payload.aff_sub1 === 'string' ? payload.aff_sub1 : undefined;
    const userId = parseUserIdFromAffSub1(affSub);
    if (userId === null) {
      const reason =
        typeof payload.flag_reason === 'string' && payload.flag_reason
          ? payload.flag_reason
          : 'unresolvable_aff_sub';
      void this.analytics.capture(
        'conversion_orphaned',
        {
          requestDistinctId: ANALYTICS_SYSTEM_DISTINCT_ID,
          platform: 'api',
        },
        {
          network: String(payload.source ?? 'involve'),
          reason,
        },
      );
      return;
    }
    void this.analytics.capture(
      'conversion_recorded',
      { userId, platform: 'api' },
      {
        source: String(payload.source ?? 'involve'),
        status: String(payload.conversion_status ?? 'unknown'),
        offer_id:
          typeof payload.offer_id === 'string' ||
          typeof payload.offer_id === 'number'
            ? payload.offer_id
            : undefined,
        amount_band: amountBand(
          typeof payload.payout === 'number' ? payload.payout : undefined,
        ),
        has_user: true,
      },
    );
  }

  async upsertConversion(
    conversion: Record<string, unknown>,
    lifecycleOptions: ConversionLifecycleOptions = {
      adapter: 'authoritative_pull',
      authoritative: true,
    },
  ): Promise<void> {
    const conversionId = conversion.conversion_id;
    if (conversionId === undefined || conversionId === null) {
      return;
    }

    const status =
      typeof conversion.conversion_status === 'string'
        ? conversion.conversion_status
        : undefined;
    const normalized: Record<string, unknown> = {
      ...conversion,
      conversion_status: normalizeConversionStatus(status),
    };

    const payload = normalized as Record<string, unknown> & {
      aff_sub1?: string;
      user_id?: import('mongoose').Types.ObjectId;
    };

    const enriched = enrichConversionWithUserId(payload);
    const isAuthoritativePull =
      lifecycleOptions.adapter === 'authoritative_pull';

    if (this.lifecycleService) {
      const outcome = await this.lifecycleService.ingest(
        enriched,
        lifecycleOptions,
      );
      if (isAuthoritativePull) {
        this.captureAuthoritativeConversionRecorded(
          enriched as Record<string, unknown>,
          outcome.outcome === 'applied' || outcome.outcome === 'legacy_applied',
        );
      }
      return;
    }

    await this.conversionModel.findOneAndUpdate(
      { conversion_id: conversionId },
      enriched,
      { upsert: true, new: true },
    );
    if (isAuthoritativePull) {
      this.captureAuthoritativeConversionRecorded(
        enriched as Record<string, unknown>,
        true,
      );
    }
  }
}
