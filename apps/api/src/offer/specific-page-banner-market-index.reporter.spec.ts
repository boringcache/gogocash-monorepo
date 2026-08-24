import { Logger } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';

import {
  SPECIFIC_PAGE_BANNER_MARKET_INDEX_MIGRATE,
  SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME,
  SpecificPageBannerMarketIndexReporter,
} from './specific-page-banner-market-index.reporter';
import { SPECIFIC_PAGE_BANNER_MODEL } from './schemas/specific-page-banner.schema';

describe('SpecificPageBannerMarketIndexReporter', () => {
  let reporter: SpecificPageBannerMarketIndexReporter;
  let collection: {
    indexes: jest.Mock;
    dropIndex: jest.Mock;
    createIndex: jest.Mock;
  };

  beforeEach(async () => {
    collection = {
      indexes: jest.fn().mockResolvedValue([{ name: '_id_', key: { _id: 1 } }]),
      dropIndex: jest.fn().mockResolvedValue('ok'),
      createIndex: jest
        .fn()
        .mockResolvedValue(SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        SpecificPageBannerMarketIndexReporter,
        {
          provide: getModelToken(SPECIFIC_PAGE_BANNER_MODEL),
          useValue: { collection, db: { name: 'test' } },
        },
      ],
    }).compile();

    reporter = moduleRef.get(SpecificPageBannerMarketIndexReporter);
  });

  it('ensureMarketUniqueIndex > given legacy target unique and cloned home market unique > then drops them and creates the sparse compound', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    collection.indexes.mockResolvedValue([
      { name: '_id_', key: { _id: 1 } },
      { name: 'target_1', key: { target: 1 }, unique: true },
      {
        name: 'uniq_banner_home_market',
        key: { market: 1 },
        unique: true,
        sparse: true,
      },
    ]);

    await reporter.ensureMarketUniqueIndex();

    expect(collection.dropIndex).toHaveBeenCalledWith('target_1');
    expect(collection.dropIndex).toHaveBeenCalledWith(
      'uniq_banner_home_market',
    );
    expect(collection.createIndex).toHaveBeenCalledWith(
      { target: 1, market: 1 },
      {
        unique: true,
        sparse: true,
        name: SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME,
      },
    );
    expect(log).toHaveBeenCalledWith(expect.stringContaining('db=test'));
    log.mockRestore();
  });

  it('ensureMarketUniqueIndex > given a failure > then warns and names the migrate command', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    collection.indexes.mockRejectedValue(new Error('not connected'));

    await reporter.ensureMarketUniqueIndex();

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(SPECIFIC_PAGE_BANNER_MARKET_INDEX_MIGRATE),
    );
    warn.mockRestore();
  });
});
