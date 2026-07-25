import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConversionIngestService } from './conversion-ingest.service';
import { Conversion } from 'src/withdraw/schemas/conversion.schema';
import { Offer } from 'src/offer/schemas/offer.schema';
import { Deeplink } from './schemas/deeplink.schema';
import { AnalyticsService } from 'src/analytics/analytics.service';
import { Types } from 'mongoose';

describe('ConversionIngestService', () => {
  let service: ConversionIngestService;
  let conversionModel: {
    findOneAndUpdate: jest.Mock;
  };
  let offerModel: {
    findOne: jest.Mock;
  };
  let deeplinkModel: {
    exists: jest.Mock;
  };
  let analytics: { capture: jest.Mock };

  const HEX24 = '68bf99fed9667685c1637607';

  beforeEach(async () => {
    conversionModel = {
      findOneAndUpdate: jest.fn().mockResolvedValue({}),
    };
    offerModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue({ merchant_id: 77 }),
        }),
      }),
    };
    // Existing tests in this describe predate the attribution-quarantine
    // check; a truthy `exists()` preserves their "matched mint" expectations
    // unchanged (see postback-attribution.spec.ts + the dedicated
    // `attribution` describe below for the unmatched-mint paths).
    deeplinkModel = {
      exists: jest.fn().mockResolvedValue({ _id: 'dl-stub' }),
    };
    analytics = { capture: jest.fn().mockResolvedValue(undefined) };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        ConversionIngestService,
        { provide: getModelToken(Conversion.name), useValue: conversionModel },
        { provide: getModelToken(Offer.name), useValue: offerModel },
        { provide: getModelToken(Deeplink.name), useValue: deeplinkModel },
        { provide: AnalyticsService, useValue: analytics },
      ],
    }).compile();

    service = moduleRef.get(ConversionIngestService);
  });

  describe('conversion_recorded analytics (PDPA-safe)', () => {
    const postback = (overrides: Record<string, string> = {}) => ({
      conversion_id: '9001',
      offer_id: '100',
      offer_name: 'Test Offer',
      datetime_conversion: '2026-06-01 10:00:00',
      payout_local: '3',
      sale_amount_local: '50',
      conversion_currency: 'THB',
      aff_sub: `user_id:${HEX24}`,
      status: 'pending',
      ...overrides,
    });

    it('captures conversion_recorded with source/status/offer/payout_band/has_user on a new postback', async () => {
      await service.upsertFromPostback(postback());

      expect(analytics.capture).toHaveBeenCalledWith(
        'conversion_recorded',
        expect.objectContaining({ userId: HEX24 }),
        expect.objectContaining({
          source: 'involve',
          status: 'pending',
          offer_id: 100,
          payout_band: '0-100',
          has_user: true,
        }),
      );
    });

    it('marks has_user false when aff_sub carries no resolvable user id', async () => {
      await service.upsertFromPostback(postback({ aff_sub: 'no-user-here' }));

      expect(analytics.capture).toHaveBeenCalledWith(
        'conversion_recorded',
        expect.anything(),
        expect.objectContaining({ has_user: false }),
      );
    });

    it('does NOT capture when the payload is skipped (non-numeric conversion_id)', async () => {
      const result = await service.upsertFromPostback(
        postback({ conversion_id: 'not-a-number' }),
      );

      expect(result).toBe('skipped');
      expect(analytics.capture).not.toHaveBeenCalled();
    });

    it('never puts raw aff_sub or sale/payout amounts in the event properties', async () => {
      await service.upsertFromPostback(postback());

      const props = analytics.capture.mock.calls[0]?.[2] ?? {};
      expect(props).not.toHaveProperty('aff_sub');
      expect(props).not.toHaveProperty('payout');
      expect(props).not.toHaveProperty('sale_amount');
    });
  });

  it('upsertFromPostback > given valid token payload > then upserts conversion with merchant_id from offer', async () => {
    const result = await service.upsertFromPostback({
      conversion_id: '9001',
      offer_id: '100',
      offer_name: 'Test Offer',
      datetime_conversion: '2026-06-01 10:00:00',
      payout_local: '3',
      sale_amount_local: '50',
      conversion_currency: 'THB',
      aff_sub: `user_id:${HEX24}`,
      status: 'pending',
    });

    expect(result).toBe('upserted');
    expect(offerModel.findOne).toHaveBeenCalledWith({
      offer_id: 100,
      source: 'involve',
    });
    expect(conversionModel.findOneAndUpdate).toHaveBeenCalledWith(
      { conversion_id: 9001 },
      expect.objectContaining({
        conversion_id: 9001,
        merchant_id: 77,
        aff_sub1: `user_id:${HEX24}`,
        user_id: new Types.ObjectId(HEX24),
      }),
      { upsert: true, new: true },
    );
  });

  it('upsertFromPostback > given same conversion_id twice > then upserts twice (idempotent key)', async () => {
    await service.upsertFromPostback({
      conversion_id: '1',
      offer_id: '2',
      offer_name: 'Offer',
      datetime_conversion: '2026-06-01 10:00:00',
      status: 'pending',
      aff_sub: `user_id:${HEX24}`,
    });
    await service.upsertFromPostback({
      conversion_id: '1',
      offer_id: '2',
      offer_name: 'Offer',
      datetime_conversion: '2026-06-01 10:00:00',
      status: 'approved',
      aff_sub: `user_id:${HEX24}`,
    });

    expect(conversionModel.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(conversionModel.findOneAndUpdate.mock.calls[1][1]).toMatchObject({
      conversion_status: 'approved',
    });
  });

  it('upsertFromPostback > given missing conversion_id > then skips upsert', async () => {
    const result = await service.upsertFromPostback({ offer_id: '1' });

    expect(result).toBe('skipped');
    expect(conversionModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  describe('upsertFromPostback > attribution', () => {
    const USER_HEX = '68bf99fed9667685c1637607';

    /**
     * Minimal Mongo query matcher, just expressive enough to evaluate the
     * predicates `hasIssuedMint` actually sends: top-level equality, `$or`,
     * and `$exists`. Used so the legacy-mint test below proves the *shape* of
     * the filter (does it treat a missing `source` as a match?), not just
     * whatever a hardcoded `mockResolvedValue` says — a stub that always
     * resolves truthy would pass equally well against the buggy
     * equality-only predicate this fix replaces.
     */
    function matchesMongoFilter(
      filter: Record<string, unknown>,
      doc: Record<string, unknown>,
    ): boolean {
      return Object.entries(filter).every(([key, condition]) => {
        if (key === '$or') {
          return (condition as Record<string, unknown>[]).some((clause) =>
            matchesMongoFilter(clause, doc),
          );
        }
        if (
          condition !== null &&
          typeof condition === 'object' &&
          '$exists' in (condition as Record<string, unknown>)
        ) {
          const present = key in doc && doc[key] !== undefined;
          return present === (condition as { $exists: boolean }).$exists;
        }
        const value = doc[key];
        if (
          value instanceof Types.ObjectId &&
          condition instanceof Types.ObjectId
        ) {
          return value.equals(condition);
        }
        return value === condition;
      });
    }

    function buildService(deeplinkExists: boolean) {
      const captured: Record<string, unknown>[] = [];
      const conversionModel = {
        findOneAndUpdate: jest.fn(
          (_f: unknown, doc: Record<string, unknown>) => {
            captured.push(doc);
            return { exec: () => Promise.resolve(doc) };
          },
        ),
      };
      const offerModel = {
        findOne: () => ({
          select: () => ({ lean: () => Promise.resolve({ merchant_id: 77 }) }),
        }),
      };
      const deeplinkModel = {
        exists: jest.fn(() =>
          Promise.resolve(deeplinkExists ? { _id: 'dl1' } : null),
        ),
      };
      const service = new ConversionIngestService(
        conversionModel as never,
        offerModel as never,
        deeplinkModel as never,
        undefined,
        undefined,
      );
      return { service, captured, deeplinkModel };
    }

    const query = {
      conversion_id: '999',
      offer_id: '1',
      status: 'paid',
      aff_sub: `user_id:${USER_HEX}`,
      payout: '5000',
      sale_amount: '5000',
    };

    it('given a postback whose user+offer has an issued mint > stays approved', async () => {
      const { service, captured } = buildService(true);
      await service.upsertFromPostback(query);
      expect(captured[0].conversion_status).toBe('approved');
      expect(captured[0].flagged).toBeUndefined();
    });

    it('given a forged postback with no issued mint > is quarantined', async () => {
      const { service, captured } = buildService(false);
      await service.upsertFromPostback(query);
      expect(captured[0].conversion_status).toBe('quarantined');
      expect(captured[0].flag_reason).toBe('unmatched_attribution');
    });

    it('given a postback with no parsable aff_sub > is quarantined without a mint lookup', async () => {
      const { service, captured, deeplinkModel } = buildService(true);
      await service.upsertFromPostback({ ...query, aff_sub: 'garbage' });
      expect(deeplinkModel.exists).not.toHaveBeenCalled();
      expect(captured[0].conversion_status).toBe('quarantined');
    });

    it('given no parsable aff_sub (hand-pasted link) > uses the unattributed reason', async () => {
      const { service, captured } = buildService(true);
      await service.upsertFromPostback({ ...query, aff_sub: '' });
      expect(captured[0].flag_reason).toBe('unattributed_manual_link');
    });

    it('given a parsable user with no mint (forgery) > uses the mismatch reason', async () => {
      const { service, captured } = buildService(false);
      await service.upsertFromPostback(query);
      expect(captured[0].flag_reason).toBe('unmatched_attribution');
    });

    it('given a forged postback > the quarantined row cannot match the approved balance filter', async () => {
      const { service, captured } = buildService(false);
      await service.upsertFromPostback(query);
      expect(captured[0].conversion_status).not.toBe('approved');
    });

    it('given a legacy mint row with no `source` field > still counts as an issued mint and stays approved', async () => {
      // Deeplink rows minted before the `source` field existed (commit
      // c6524b0d, 2026-07-13) have no `source` key at all — not `source: null`,
      // simply absent. `findOne({ source: 'involve' })` never matches a
      // missing key, so a naive equality predicate would quarantine every
      // legacy-minted conversion as an unmatched/forged claim.
      const legacyDeeplink = {
        user_id: new Types.ObjectId(USER_HEX),
        offer_id: 1,
      };
      const captured: Record<string, unknown>[] = [];
      const conversionModel = {
        findOneAndUpdate: jest.fn(
          (_f: unknown, doc: Record<string, unknown>) => {
            captured.push(doc);
            return { exec: () => Promise.resolve(doc) };
          },
        ),
      };
      const offerModel = {
        findOne: () => ({
          select: () => ({ lean: () => Promise.resolve({ merchant_id: 77 }) }),
        }),
      };
      const deeplinkModel = {
        exists: jest.fn((filter: Record<string, unknown>) =>
          Promise.resolve(
            matchesMongoFilter(filter, legacyDeeplink)
              ? { _id: 'legacy-dl' }
              : null,
          ),
        ),
      };
      const service = new ConversionIngestService(
        conversionModel as never,
        offerModel as never,
        deeplinkModel as never,
        undefined,
        undefined,
      );

      await service.upsertFromPostback(query);

      expect(deeplinkModel.exists).toHaveBeenCalled();
      expect(captured[0].conversion_status).toBe('approved');
      expect(captured[0].flagged).toBeUndefined();
    });

    it('given a forged postback routed through the lifecycle service (production path) > the projected status is still quarantined', async () => {
      const lifecycleCaptured: Record<string, unknown>[] = [];
      const lifecycleStub = {
        ingest: jest.fn((doc: Record<string, unknown>) => {
          lifecycleCaptured.push(doc);
          return Promise.resolve({ outcome: 'applied' });
        }),
      };
      const conversionModel = { findOneAndUpdate: jest.fn() };
      const offerModel = {
        findOne: () => ({
          select: () => ({ lean: () => Promise.resolve({ merchant_id: 77 }) }),
        }),
      };
      const deeplinkModel = { exists: jest.fn(() => Promise.resolve(null)) };
      const service = new ConversionIngestService(
        conversionModel as never,
        offerModel as never,
        deeplinkModel as never,
        lifecycleStub as never,
        undefined,
      );

      await service.upsertFromPostback(query);

      // InvolveModule imports QuestTaskEngineModule, which provides
      // QuestConversionLifecycleService — so in production the @Optional()
      // lifecycleService IS injected, and upsertConversion routes through
      // `this.lifecycleService.ingest(...)` instead of
      // `conversionModel.findOneAndUpdate`. This test exercises that branch
      // directly so the quarantine guarantee is pinned on the writer
      // production actually uses, not only on the DI-less fallback.
      expect(lifecycleStub.ingest).toHaveBeenCalled();
      expect(lifecycleCaptured[0].conversion_status).toBe('quarantined');
      expect(conversionModel.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('given a postback that is BOTH out-of-range AND unmatched > quarantine wins but the amount-range signal survives in raw', async () => {
      // Seam between Task 2 (amount bounds-checking in the mapper) and Task 1
      // (attribution quarantine): the mapper already stamps
      // flag_reason: 'amount_out_of_range' before this guard ever runs, since
      // payout magnitude here (99999999999) exceeds MAX_CONVERSION_AMOUNT.
      // The row must still land quarantined (unmatched_attribution is the
      // primary, balance-relevant reason), but the out-of-range diagnostic
      // must not be silently lost for ops review.
      const { service, captured } = buildService(false);
      await service.upsertFromPostback({ ...query, payout: '99999999999' });

      expect(captured[0].conversion_status).toBe('quarantined');
      expect(captured[0].flag_reason).toBe('unmatched_attribution');
      expect(
        (captured[0].raw as Record<string, unknown>).original_flag_reason,
      ).toBe('amount_out_of_range');
    });
  });
});
