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

function deps(conversionDoc: Record<string, unknown>) {
  const removed: unknown[][] = [];
  return {
    removed,
    updates: [] as Record<string, unknown>[],
    conversionModel: {
      updateOne: jest.fn(function (
        this: void,
        _f: Record<string, unknown>,
        _u: Record<string, unknown>,
      ) {
        return Promise.resolve({ modifiedCount: 1, matchedCount: 1 });
      }),
      findOne: () => ({ lean: () => Promise.resolve(conversionDoc) }),
    },
    pointService: {
      removePointsFromUser: (...args: unknown[]) => {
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

  it('given a conversion that never paid out > refuses to reverse', async () => {
    const conversion = completedConversion({
      legacy_point_reconciliation_status: 'ready',
      add_point: false,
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
});
