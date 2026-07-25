import { Types } from 'mongoose';
import * as helper from 'src/utils/helper';
import { WithdrawService } from './withdraw.service';

jest.mock('src/utils/helper', () => ({
  ...jest.requireActual('src/utils/helper'),
  rateCurrencyUSD: jest.fn(),
}));

// Focused unit harness: the default scaffold spec cannot compile the full DI
// graph (pre-existing), so the method under test gets exactly the model seams
// it touches. Reproduces the live staging 500: a fresh phone-OTP user has
// NEITHER mobile NOR email on the user doc, and the MyCashback email lookup
// ran `email: { $regex: undefined }`, which MongoDB rejects.
function buildService({
  user,
  myCashbackFind,
  userFindOne,
  withdrawFind,
}: {
  user: Record<string, unknown>;
  myCashbackFind: jest.Mock;
  userFindOne?: jest.Mock;
  withdrawFind?: jest.Mock;
}): WithdrawService {
  const service = Object.create(WithdrawService.prototype) as WithdrawService;
  (service as unknown as Record<string, unknown>).userModel = {
    findOne: userFindOne ?? jest.fn().mockResolvedValue(user),
  };
  (service as unknown as Record<string, unknown>).userMyCashbackModel = {
    find: myCashbackFind,
  };
  (service as unknown as Record<string, unknown>).withdrawModel = {
    find:
      withdrawFind ??
      jest.fn(() => ({
        lean: jest.fn().mockResolvedValue([]),
      })),
  };
  return service;
}

describe('WithdrawService.checkWithdrawMyCashback', () => {
  const userId = new Types.ObjectId().toString();

  it('given a fresh phone-OTP user with neither mobile nor email > then returns zeroed totals without an undefined-email query', async () => {
    const myCashbackFind = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([]),
    }));
    const service = buildService({
      user: { _id: new Types.ObjectId(userId), provider: 'phone' },
      myCashbackFind,
    });

    const result = await service.checkWithdrawMyCashback(userId);

    expect(result).toEqual({
      totalMyCashbackTHB: 0,
      totalMyCashbackUSD: 0,
      availableUSD: 0,
      availableTHB: 0,
      conversionIdMyCashback: [],
    });
    // The defect: this was called with { email: { $regex: undefined } }.
    expect(myCashbackFind).not.toHaveBeenCalled();
  });

  // #810 — money may only settle against an explicitly linked MyCashback
  // account. These two replace the old "the email lookup still runs" and
  // "escapes and anchors the email regex" tests: there is no phone or email
  // lookup on this path any more, because matching on a recycled Thai mobile
  // (or an email) is exactly what let one customer inherit another's balance.
  it('given a user with an email and phone but NO link > then nothing is looked up and totals are zero', async () => {
    const myCashbackFind = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([]),
    }));
    const service = buildService({
      user: {
        _id: new Types.ObjectId(userId),
        email: 'user@example.com',
        mobile: '+66812345678',
        provider: 'google.com',
      },
      myCashbackFind,
    });

    const result = await service.checkWithdrawMyCashback(userId);

    // Fails closed: no query at all, so no balance can be inherited.
    expect(myCashbackFind).not.toHaveBeenCalled();
    expect(result.totalMyCashbackTHB).toBe(0);
    expect(result.totalMyCashbackUSD).toBe(0);
    expect(result.availableTHB).toBe(0);
    expect(result.availableUSD).toBe(0);
    expect(result.conversionIdMyCashback).toEqual([]);
  });

  it('given a linked user > then it resolves by linked _id only', async () => {
    const linkedId = new Types.ObjectId();
    const myCashbackFind = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([]),
    }));
    const service = buildService({
      user: {
        _id: new Types.ObjectId(userId),
        email: 'user@example.com',
        mobile: '+66812345678',
        mycashback_linked_ids: [linkedId],
        provider: 'google.com',
      },
      myCashbackFind,
    });

    await service.checkWithdrawMyCashback(userId);

    const [[query]] = myCashbackFind.mock.calls as unknown as [
      [Record<string, unknown>],
    ];
    expect(query).toEqual({ _id: { $in: [linkedId] } });
    // No phone/email predicate may survive anywhere in the query.
    expect(JSON.stringify(query)).not.toContain('phoneNumber');
    expect(JSON.stringify(query)).not.toContain('email');
  });

  it('given an already-loaded user doc > then skips userModel.findOne', async () => {
    const userFindOne = jest.fn();
    const myCashbackFind = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([]),
    }));
    const loadedUser = {
      _id: new Types.ObjectId(userId),
      email: 'user@example.com',
      provider: 'google.com',
    };
    const service = buildService({
      user: loadedUser,
      myCashbackFind,
      userFindOne,
    });

    await service.checkWithdrawMyCashback(userId, loadedUser as never);

    expect(userFindOne).not.toHaveBeenCalled();
  });

  it('given mixed USD and THB balances > then totalMyCashbackUSD sums per-currency conversions', async () => {
    const rateCurrencyUSD = helper.rateCurrencyUSD as jest.Mock;
    rateCurrencyUSD.mockResolvedValue({ THB: 35 });

    const cashbackId = new Types.ObjectId();
    const secondCashbackId = new Types.ObjectId();
    const myCashbackFind = jest.fn(() => ({
      lean: jest.fn().mockResolvedValue([
        {
          _id: cashbackId,
          balance: [{ amount: 10, currency: 'USD' }],
        },
        {
          _id: secondCashbackId,
          balance: [{ amount: 700, currency: 'THB' }],
        },
      ]),
    }));
    const service = buildService({
      user: {
        _id: new Types.ObjectId(userId),
        email: 'user@example.com',
        // Both accounts must be EXPLICITLY linked for their balances to count
        // (#810) — one person legitimately holding two MyCashback accounts is
        // the real case the production data showed, but it now requires a
        // recorded link per account rather than a shared phone number.
        mycashback_linked_ids: [cashbackId, secondCashbackId],
        provider: 'google.com',
      },
      myCashbackFind,
    });

    const result = await service.checkWithdrawMyCashback(userId);

    expect(result.totalMyCashbackUSD).toBeCloseTo(30, 5);
    expect(result.totalMyCashbackTHB).toBeCloseTo(1050, 5);
    expect(result.availableUSD).toBeCloseTo(30, 5);
    expect(result.availableTHB).toBeCloseTo(1050, 5);
  });

  // ── Both sides of the ledger must be scoped THE SAME WAY ──────────────────
  // The balance above is scoped by account (`_id: { $in: linkedIds }`). The
  // already-withdrawn deduction must be scoped by account too, and by nothing
  // else. A `user_id` clause on the deduction alone hides a withdrawal that
  // settled against the same account under a different user while still
  // crediting that account's full balance, which pays the same money out twice.
  // Nothing pinned this before, so the clause could be reintroduced silently.
  describe('already-withdrawn deduction scope', () => {
    it('given a linked user > then the deduction query filters by account and status only, never by user_id', async () => {
      (helper.rateCurrencyUSD as jest.Mock).mockResolvedValue({ THB: 35 });

      const cashbackId = new Types.ObjectId();
      const myCashbackFind = jest.fn(() => ({
        lean: jest
          .fn()
          .mockResolvedValue([
            { _id: cashbackId, balance: [{ amount: 1000, currency: 'THB' }] },
          ]),
      }));
      const withdrawFind = jest.fn(() => ({
        lean: jest.fn().mockResolvedValue([]),
      }));
      const service = buildService({
        user: {
          _id: new Types.ObjectId(userId),
          mycashback_linked_ids: [cashbackId],
          provider: 'google.com',
        },
        myCashbackFind,
        withdrawFind,
      });

      await service.checkWithdrawMyCashback(userId);

      const [[query]] = withdrawFind.mock.calls as unknown as [
        [Record<string, unknown>],
      ];
      expect(query).toEqual({
        mycashback_id: { $in: [cashbackId] },
        status: { $in: ['approved', 'pending', 'paid'] },
      });
      // Spelled out separately: `toEqual` above already rejects an extra key,
      // but this is the assertion whose failure names the actual defect.
      expect(Object.keys(query)).not.toContain('user_id');
      expect(JSON.stringify(query)).not.toContain('user_id');
    });

    it('given a settled withdrawal on the linked account recorded under ANOTHER user_id > then it is deducted, so the balance cannot be paid out twice', async () => {
      (helper.rateCurrencyUSD as jest.Mock).mockResolvedValue({ THB: 35 });

      const cashbackId = new Types.ObjectId();
      const previousOwnerId = new Types.ObjectId();
      const myCashbackFind = jest.fn(() => ({
        lean: jest
          .fn()
          .mockResolvedValue([
            { _id: cashbackId, balance: [{ amount: 8000, currency: 'THB' }] },
          ]),
      }));

      // Stands in for MongoDB: the row was booked by the user the old
      // phone/email heuristic picked, before an operator resolved this contested
      // account to the current user. An account-scoped query returns it; a query
      // that also pinned `user_id` would not, which is what the empty branch
      // reproduces — so reintroducing the clause fails this test.
      const settledUnderPreviousOwner = {
        user_id: previousOwnerId,
        mycashback_id: [cashbackId],
        amount_net: 5000,
        currency: 'THB',
        status: 'paid',
      };
      const withdrawFind = jest.fn((query: Record<string, unknown>) => ({
        lean: jest
          .fn()
          .mockResolvedValue(
            'user_id' in query ? [] : [settledUnderPreviousOwner],
          ),
      }));

      const service = buildService({
        user: {
          _id: new Types.ObjectId(userId),
          mycashback_linked_ids: [cashbackId],
          provider: 'google.com',
        },
        myCashbackFind,
        withdrawFind,
      });

      const result = await service.checkWithdrawMyCashback(userId);

      expect(result.totalMyCashbackTHB).toBeCloseTo(8000, 5);
      // 8000 credited − 5000 already drawn against the same account.
      expect(result.availableTHB).toBeCloseTo(3000, 5);
      expect(result.availableUSD).toBeCloseTo(3000 / 35, 5);
      // The double-payout number: the full balance must NOT be withdrawable.
      expect(result.availableTHB).not.toBeCloseTo(8000, 5);
    });
  });
});
