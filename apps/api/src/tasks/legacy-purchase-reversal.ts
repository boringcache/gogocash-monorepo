import { canonicalConversionIdentity } from '../quest-task-engine/conversion-provider-identity';
import { parseUserIdFromAffSub1 } from 'src/withdraw/conversion-user-id.util';

/** Reversal identity — deliberately distinct from the payout key so the add
 * and the remove rows can coexist under the unique idempotency index. */
export function legacyPurchaseReversalKey(
  conversion: Record<string, unknown>,
): string {
  return `legacy:purchase:reversal:conversion:${canonicalConversionIdentity(conversion)}`;
}

const REVERSIBLE_STATUSES = new Set(['rejected', 'reversed']);

interface ReversibleConversion {
  _id: unknown;
  conversion_id: number;
  conversion_status?: string;
  add_point?: boolean;
  user_id?: { toString(): string } | string;
  aff_sub1?: string;
  legacy_point_reconciliation_status?: string;
  legacy_point_payout_key?: string;
  legacy_point_amount?: number;
}

interface ConversionStateModel {
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
  ): Promise<{ modifiedCount?: number; matchedCount?: number }>;
  findOne(filter: Record<string, unknown>): {
    lean(): Promise<ReversibleConversion | null>;
  };
}

interface PointReverser {
  removePointsFromUser(
    userId: string,
    points: number,
    conversionId: number,
    action: string | undefined,
    idempotencyKey: string,
  ): Promise<unknown>;
}

function userIdForConversion(conversion: ReversibleConversion): string {
  const direct = conversion.user_id?.toString().trim() ?? '';
  const affiliate = parseUserIdFromAffSub1(conversion.aff_sub1) ?? '';
  if (direct && affiliate && direct !== affiliate) {
    throw new Error('Purchase conversion user identity conflicts');
  }
  const userId = direct || affiliate;
  if (!userId) throw new Error('Purchase conversion user identity is missing');
  return userId;
}

/**
 * Undo a legacy purchase cashback whose conversion has since been rejected or
 * reversed by the network.
 *
 * Mirrors `awardReconciledPurchaseConversion`'s discipline: it reverses only
 * the amount that was FROZEN at payout time (never a recomputed one, so an
 * FX-rate change cannot alter the debit), and it fences the state transition
 * with a CAS update so two concurrent runs cannot both claim the reversal.
 */
export async function reverseCompletedPurchaseConversion(
  conversion: ReversibleConversion,
  dependencies: {
    conversionModel: ConversionStateModel;
    pointService: PointReverser;
    now?: Date;
  },
) {
  const status = String(conversion.conversion_status ?? '').toLowerCase();
  if (!REVERSIBLE_STATUSES.has(status)) {
    throw new Error(
      `Purchase conversion status ${status || '(unset)'} is not reversible`,
    );
  }
  if (
    conversion.legacy_point_reconciliation_status !== 'completed' ||
    conversion.add_point !== true
  ) {
    throw new Error('Purchase conversion is not reversible: it never paid out');
  }
  const amount = conversion.legacy_point_amount;
  if (!Number.isSafeInteger(amount) || Number(amount) < 0) {
    throw new Error('Frozen purchase Point amount is invalid or missing');
  }

  const userId = userIdForConversion(conversion);
  const reversalKey = legacyPurchaseReversalKey(
    conversion as unknown as Record<string, unknown>,
  );

  // Claim the reversal before mutating the ledger, so a crash between the two
  // leaves a retryable state rather than a silent double-debit window.
  const claim = await dependencies.conversionModel.updateOne(
    {
      _id: conversion._id,
      legacy_point_reconciliation_status: 'completed',
      add_point: true,
    },
    {
      $set: {
        legacy_point_reconciliation_status: 'quarantined',
        legacy_point_reversal_key: reversalKey,
        legacy_point_reversed_at: dependencies.now ?? new Date(),
      },
    },
  );
  if (claim.matchedCount === 0) {
    const winner = await dependencies.conversionModel
      .findOne({ _id: conversion._id })
      .lean();
    if (winner?.legacy_point_reconciliation_status !== 'quarantined') {
      throw new Error('Purchase conversion reversal fence was lost');
    }
  }

  // Idempotent by reversalKey: safe to re-run after a crash.
  await dependencies.pointService.removePointsFromUser(
    userId,
    Number(amount),
    conversion.conversion_id,
    'purchase_reversal',
    reversalKey,
  );

  return { reversal_key: reversalKey, amount: Number(amount) };
}
