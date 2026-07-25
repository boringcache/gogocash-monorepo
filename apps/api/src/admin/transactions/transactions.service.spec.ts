import { Types } from 'mongoose';

import { TransactionsService } from './transactions.service';

// prod-readiness F9: the admin transactions list previously loaded the ENTIRE
// Conversion + Withdraw collections into the API heap (no DB-level limit) and
// paginated in memory — an OOM risk as the money collections grow. The DB
// queries must now be bounded to skip+limit rows per collection, which is still
// enough to build the correct merged/sorted page.
describe('TransactionsService.findAll bounded fetch', () => {
  const makeChain = (rows: unknown[]) => {
    const chain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(rows),
    };
    return chain;
  };
  const makeCount = (n: number) => ({
    exec: jest.fn().mockResolvedValue(n),
  });

  const buildService = (
    conversionRows: unknown[],
    withdrawalRows: unknown[],
  ) => {
    const conversionChain = makeChain(conversionRows);
    const withdrawalChain = makeChain(withdrawalRows);
    const conversionModel = {
      find: jest.fn().mockReturnValue(conversionChain),
      countDocuments: jest.fn().mockReturnValue(makeCount(9999)),
    };
    const withdrawModel = {
      find: jest.fn().mockReturnValue(withdrawalChain),
      countDocuments: jest.fn().mockReturnValue(makeCount(8888)),
    };
    const service = new TransactionsService(
      conversionModel as never,
      withdrawModel as never,
    );
    return { service, conversionChain, withdrawalChain };
  };

  const conv = (iso: string) => ({
    _id: new Types.ObjectId(),
    user_id: new Types.ObjectId(),
    payout: 10,
    conversion_status: 'approved',
    datetime_conversion: new Date(iso),
  });
  const wd = (iso: string) => ({
    _id: new Types.ObjectId(),
    user_id: new Types.ObjectId(),
    amount_total: 5,
    status: 'pending',
    createdAt: new Date(iso),
  });

  it('bounds each collection query to skip+limit rows (page 1)', async () => {
    const { service, conversionChain, withdrawalChain } = buildService(
      [conv('2026-01-02T00:00:00Z')],
      [wd('2026-01-01T00:00:00Z')],
    );

    await service.findAll({ page: '1', limit: '20' });

    // skip (0) + limit (20) = 20 rows max per collection.
    expect(conversionChain.limit).toHaveBeenCalledWith(20);
    expect(withdrawalChain.limit).toHaveBeenCalledWith(20);
  });

  it('bounds to skip+limit for deep pages (page 3, limit 10 => 30)', async () => {
    const { service, conversionChain, withdrawalChain } = buildService([], []);

    await service.findAll({ page: '3', limit: '10' });

    expect(conversionChain.limit).toHaveBeenCalledWith(30);
    expect(withdrawalChain.limit).toHaveBeenCalledWith(30);
  });

  it('still merges + sorts the bounded rows into a correct descending page', async () => {
    const { service } = buildService(
      [conv('2026-01-03T00:00:00Z')],
      [wd('2026-01-05T00:00:00Z')],
    );

    const result = await service.findAll({ page: '1', limit: '20' });

    expect(result.data).toHaveLength(2);
    // Newest first: the withdrawal (Jan 5) outranks the conversion (Jan 3).
    expect(result.data[0].type).toBe('withdrawal');
    expect(result.data[1].type).toBe('conversion');
    expect(result.meta.total).toBe(9999 + 8888);
  });
});
