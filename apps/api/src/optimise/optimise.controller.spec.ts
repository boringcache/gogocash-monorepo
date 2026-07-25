import { Test, TestingModule } from '@nestjs/testing';
import { OptimiseController } from './optimise.controller';
import { ConversionIngestService } from 'src/involve/conversion-ingest.service';

describe('OptimiseController', () => {
  let controller: OptimiseController;
  let ingestService: jest.Mocked<Partial<ConversionIngestService>>;

  beforeEach(async () => {
    ingestService = {
      upsertConversion: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OptimiseController],
      providers: [
        {
          provide: ConversionIngestService,
          useValue: ingestService,
        },
      ],
    }).compile();

    controller = module.get<OptimiseController>(OptimiseController);
  });

  it('handles GET postback successfully', async () => {
    const res = await controller.handleGetPostback({
      conversionId: 'OPT-100',
      productId: '42',
      status: 'validated',
      orderValue: '100',
      commission: '5',
      uid: '66a1b2c3d4e5f67890123456',
    });
    expect(res).toBe('OK');
    expect(ingestService.upsertConversion).toHaveBeenCalledWith(
      expect.objectContaining({
        provider_conversion_id: 'OPT-100',
        source: 'optimise',
        conversion_status: 'approved',
        aff_sub1: 'user_id:66a1b2c3d4e5f67890123456',
      }),
      { adapter: 'postback', authoritative: false },
    );
  });

  it('handles POST postback successfully', async () => {
    const res = await controller.handlePostPostback(
      {
        conversionId: 'OPT-200',
        productId: 50,
        status: 'pending',
        orderValue: 200,
        commission: 10,
        uniqueIds: { uid: '66a1b2c3d4e5f67890123456' },
      },
      {},
    );
    expect(res).toBe('OK');
    expect(ingestService.upsertConversion).toHaveBeenCalledWith(
      expect.objectContaining({
        provider_conversion_id: 'OPT-200',
        source: 'optimise',
        conversion_status: 'pending',
      }),
      { adapter: 'postback', authoritative: false },
    );
  });

  it('returns SKIPPED when payload is missing conversionId', async () => {
    const res = await controller.handleGetPostback({});
    expect(res).toBe('SKIPPED');
    expect(ingestService.upsertConversion).not.toHaveBeenCalled();
  });
});
