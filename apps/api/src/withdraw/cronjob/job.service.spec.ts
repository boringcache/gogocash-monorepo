import { JobService } from './job.service';

describe('JobService conversion source writes', () => {
  it('routes provider-paid rows through ConversionIngestService without a bulk status mutation', async () => {
    const conversion = {
      conversion_id: 701,
      conversion_status: 'paid',
      datetime_conversion: new Date('2026-07-17T00:00:00.000Z'),
    };
    const involveService = {
      getConversionRange: jest.fn().mockResolvedValue({
        data: { data: [conversion], nextPage: false },
      }),
    };
    const conversionIngestService = {
      upsertConversion: jest.fn().mockResolvedValue(undefined),
    };
    const service = new JobService(
      involveService as never,
      conversionIngestService as never,
      {} as never,
    );
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);

    try {
      await service.syncConversion();
    } finally {
      log.mockRestore();
    }

    expect(conversionIngestService.upsertConversion).toHaveBeenCalledTimes(1);
    expect(conversionIngestService.upsertConversion).toHaveBeenCalledWith(
      conversion,
    );
  });

  it('skips syncOptimiseConversions when feature flag is not enabled', async () => {
    delete process.env.ENABLE_OPTIMISE_CONVERSION_INGESTION;
    const optimiseService = {
      getConversions: jest.fn(),
    };
    const conversionIngestService = {
      upsertConversion: jest.fn(),
    };
    const service = new JobService(
      {} as never,
      conversionIngestService as never,
      {} as never,
      optimiseService as never,
    );

    await service.syncOptimiseConversions();
    expect(optimiseService.getConversions).not.toHaveBeenCalled();
    expect(conversionIngestService.upsertConversion).not.toHaveBeenCalled();
  });

  it('ingests Optimise conversions when feature flag is enabled', async () => {
    process.env.ENABLE_OPTIMISE_CONVERSION_INGESTION = 'true';
    const optConversion = {
      conversion_id: 12345,
      provider_conversion_id: 'OPT-1',
      source: 'optimise',
    };
    const optimiseService = {
      getConversions: jest.fn().mockResolvedValue([optConversion]),
    };
    const conversionIngestService = {
      upsertConversion: jest.fn().mockResolvedValue(undefined),
    };
    const service = new JobService(
      {} as never,
      conversionIngestService as never,
      {} as never,
      optimiseService as never,
    );

    await service.syncOptimiseConversions('2026-07-01', '2026-07-20');
    expect(optimiseService.getConversions).toHaveBeenCalledWith(
      '2026-07-01',
      '2026-07-20',
    );
    expect(conversionIngestService.upsertConversion).toHaveBeenCalledWith(
      optConversion,
    );
    delete process.env.ENABLE_OPTIMISE_CONVERSION_INGESTION;
  });

  it('skips syncAccesstradeConversions when feature flag is not enabled', async () => {
    delete process.env.ENABLE_ACCESSTRADE_CONVERSION_INGESTION;
    const accesstradeService = {
      getConversions: jest.fn(),
    };
    const conversionIngestService = {
      upsertConversion: jest.fn(),
    };
    const service = new JobService(
      {} as never,
      conversionIngestService as never,
      {} as never,
      undefined,
      accesstradeService as never,
    );

    await service.syncAccesstradeConversions();
    expect(accesstradeService.getConversions).not.toHaveBeenCalled();
    expect(conversionIngestService.upsertConversion).not.toHaveBeenCalled();
  });

  it('ingests Accesstrade conversions when feature flag is enabled', async () => {
    process.env.ENABLE_ACCESSTRADE_CONVERSION_INGESTION = 'true';
    const atConversion = {
      conversion_id: 67890,
      provider_conversion_id: 'AT-1',
      source: 'accesstrade',
    };
    const accesstradeService = {
      getConversions: jest.fn().mockResolvedValue([atConversion]),
    };
    const conversionIngestService = {
      upsertConversion: jest.fn().mockResolvedValue(undefined),
    };
    const service = new JobService(
      {} as never,
      conversionIngestService as never,
      {} as never,
      undefined,
      accesstradeService as never,
    );

    await service.syncAccesstradeConversions('2026-07-01', '2026-07-20');
    expect(accesstradeService.getConversions).toHaveBeenCalledWith(
      '2026-07-01',
      '2026-07-20',
    );
    expect(conversionIngestService.upsertConversion).toHaveBeenCalledWith(
      atConversion,
    );
    delete process.env.ENABLE_ACCESSTRADE_CONVERSION_INGESTION;
  });
});

