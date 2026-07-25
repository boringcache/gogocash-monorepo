import {
  legacyPurchaseReversalKey,
  reverseCompletedPurchaseConversion,
} from './legacy-purchase-reversal';

function completedConversion(overrides: Record<string, unknown> = {}) {
  return {
    _id: 'c1',
    conversion_id: 999,
    source: 'involve',
    provider_account: 'default',
    user_id: '68bf99fed9667685c1637607',
    conversion_status: 'rejected',
    add_point: true,
    legacy_point_reconciliation_status: 'completed',
    legacy_point_payout_key: 'legacy:purchase:conversion:involve:default:999',
    legacy_point_amount: 250,
    ...overrides,
  };
}

/**
 * `claimMatchedCount` simulates the CAS claim's outcome (1 = this run won it,
 * 0 = someone else's write already changed the row, forcing the fence-lost
 * `findOne` re-check). `winner` is what that re-check observes — defaults to
 * the same document that was claimed against when not overridden. `callOrder`
 * records 'claim'/'remove' pushes so tests can assert the debit never runs
 * before the claim.
 */
function deps(
  conversionDoc: Record<string, unknown>,
  options: {
    claimMatchedCount?: number;
    winner?: Record<string, unknown> | null;
  } = {},
) {
  const removed: unknown[][] = [];
  const updates: Array<{
    filter: Record<string, unknown>;
    update: Record<string, unknown>;
  }> = [];
  const callOrder: string[] = [];
  const matchedCount = options.claimMatchedCount ?? 1;
  const winner = options.winner === undefined ? conversionDoc : options.winner;
  return {
    removed,
    updates,
    callOrder,
    conversionModel: {
      updateOne: jest.fn(function (
        this: void,
        filter: Record<string, unknown>,
        update: Record<string, unknown>,
      ) {
        updates.push({ filter, update });
        callOrder.push('claim');
        return Promise.resolve({ modifiedCount: matchedCount, matchedCount });
      }),
      findOne: () => ({ lean: () => Promise.resolve(winner) }),
    },
    pointService: {
      removePointsFromUser: (...args: unknown[]) => {
        callOrder.push('remove');
        removed.push(args);
        return Promise.resolve({});
      },
    },
  };
}

describe('reverseCompletedPurchaseConversion', () => {
  it('given a rejected but completed conversion > removes the frozen amount', async () => {
    const conversion = completedConversion();
    const d = deps(conversion);
    const result = await reverseCompletedPurchaseConversion(
      conversion,
      d as never,
    );
    expect(d.removed).toHaveLength(1);
    expect(d.removed[0][1]).toBe(250);
    expect(result.amount).toBe(250);
  });

  it('given a reversal > uses a key distinct from the payout key', async () => {
    const conversion = completedConversion();
    const d = deps(conversion);
    await reverseCompletedPurchaseConversion(conversion, d as never);
    const usedKey = d.removed[0][4];
    expect(usedKey).toBe(legacyPurchaseReversalKey(conversion));
    expect(usedKey).not.toBe(conversion.legacy_point_payout_key);
  });

  it('given a still-approved conversion > refuses to reverse', async () => {
    const conversion = completedConversion({ conversion_status: 'approved' });
    const d = deps(conversion);
    await expect(
      reverseCompletedPurchaseConversion(conversion, d as never),
    ).rejects.toThrow(/not reversible/i);
    expect(d.removed).toHaveLength(0);
  });

  // Split from a single combined-variable test: mutating away the add_point
  // guard alone must still fail this one (status is otherwise a valid
  // 'completed' payout), and mutating away the status guard alone must still
  // fail the next one (add_point is otherwise true). A combined test cannot
  // distinguish which guard clause actually fired.
  it('given add_point is not true but the reconciliation status is completed > refuses to reverse', async () => {
    const conversion = completedConversion({ add_point: false });
    const d = deps(conversion);
    await expect(
      reverseCompletedPurchaseConversion(conversion, d as never),
    ).rejects.toThrow(/not reversible/i);
    expect(d.removed).toHaveLength(0);
  });

  it('given the reconciliation status is not completed but add_point is true > refuses to reverse', async () => {
    const conversion = completedConversion({
      legacy_point_reconciliation_status: 'ready',
    });
    const d = deps(conversion);
    await expect(
      reverseCompletedPurchaseConversion(conversion, d as never),
    ).rejects.toThrow(/not reversible/i);
    expect(d.removed).toHaveLength(0);
  });

  it('given no frozen amount > refuses to reverse rather than guessing', async () => {
    const conversion = completedConversion({ legacy_point_amount: undefined });
    const d = deps(conversion);
    await expect(
      reverseCompletedPurchaseConversion(conversion, d as never),
    ).rejects.toThrow(/amount/i);
    expect(d.removed).toHaveLength(0);
  });

  // Mirrors the payout writer's CAS discipline (awardReconciledPurchaseConversion,
  // legacy-purchase-writer.ts:146-172): every precondition read from the
  // caller-supplied snapshot must be re-asserted atomically in the claim
  // filter, or a stale snapshot (an amount the reconciliation planner has
  // since corrected, a payout key it rewrote, or a status Involve's
  // authoritative re-ingest flipped) can win a claim it should have lost.
  it('given a claim attempt > pins every money-relevant precondition into the CAS filter', async () => {
    const conversion = completedConversion();
    const d = deps(conversion);
    await reverseCompletedPurchaseConversion(conversion, d as never);
    expect(d.updates).toHaveLength(1);
    expect(d.updates[0].filter).toEqual({
      _id: conversion._id,
      legacy_point_reconciliation_status: 'completed',
      add_point: true,
      conversion_status: conversion.conversion_status,
      legacy_point_amount: conversion.legacy_point_amount,
      legacy_point_payout_key: conversion.legacy_point_payout_key,
    });
  });

  it('given a successful claim > calls the CAS claim before the point debit', async () => {
    const conversion = completedConversion();
    const d = deps(conversion);
    await reverseCompletedPurchaseConversion(conversion, d as never);
    expect(d.callOrder).toEqual(['claim', 'remove']);
  });

  // 'quarantined' is the reconciliation planner's shared anomaly marker — it
  // is written for unrelated data-integrity holds too (amount/currency
  // mismatches, lineage conflicts, ...), so the status alone can never prove
  // THIS reversal won the claim. Only the reversal key this run itself wrote
  // (or would write) is a valid discriminator.
  it("given a lost claim whose winner carries this reversal's own key > resumes and still removes the frozen amount", async () => {
    const conversion = completedConversion();
    const key = legacyPurchaseReversalKey(conversion);
    const winner = {
      ...conversion,
      legacy_point_reconciliation_status: 'quarantined',
      legacy_point_reversal_key: key,
    };
    const d = deps(conversion, { claimMatchedCount: 0, winner });
    const result = await reverseCompletedPurchaseConversion(
      conversion,
      d as never,
    );
    expect(d.removed).toHaveLength(1);
    expect(result.amount).toBe(250);
  });

  it('given a lost claim whose winner carries a different or missing reversal key > refuses, and never debits', async () => {
    const conversion = completedConversion();
    const winner = {
      ...conversion,
      legacy_point_reconciliation_status: 'quarantined',
      legacy_point_reversal_key:
        'legacy:purchase:reversal:conversion:involve:default:unrelated-hold',
    };
    const d = deps(conversion, { claimMatchedCount: 0, winner });
    await expect(
      reverseCompletedPurchaseConversion(conversion, d as never),
    ).rejects.toThrow(/fence was lost/i);
    expect(d.removed).toHaveLength(0);
  });

  // Proves the "retryable state" claim is actually true: a caller that
  // re-fetches the live row after a crash between the claim and the debit
  // sees it already quarantined under this reversal's own key, and must be
  // able to resume the debit rather than being told "it never paid out".
  it("given the live snapshot is already quarantined by this reversal's own key > resumes the debit instead of refusing as unpaid", async () => {
    const base = completedConversion();
    const key = legacyPurchaseReversalKey(base);
    const conversion = {
      ...base,
      legacy_point_reconciliation_status: 'quarantined',
      legacy_point_reversal_key: key,
    };
    // A real claim filter requires status 'completed', so re-attempting it
    // against an already-quarantined row naturally reports matchedCount: 0.
    const d = deps(conversion, { claimMatchedCount: 0, winner: conversion });
    const result = await reverseCompletedPurchaseConversion(
      conversion,
      d as never,
    );
    expect(d.removed).toHaveLength(1);
    expect(result.amount).toBe(250);
  });
});
