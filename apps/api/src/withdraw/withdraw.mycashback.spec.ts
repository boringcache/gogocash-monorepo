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
});
