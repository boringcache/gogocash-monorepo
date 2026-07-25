import { Controller, Get, Post, Req, Body, Query } from '@nestjs/common';
import { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { ConversionIngestService } from 'src/involve/conversion-ingest.service';
import { mapOptimiseConversionToConversionPayload } from './optimise.mappers';

@ApiTags('Optimise')
@Controller('optimise')
export class OptimiseController {
  constructor(
    private readonly conversionIngestService: ConversionIngestService,
  ) {}

  @Get('postback')
  async handleGetPostback(@Query() query: Record<string, unknown>): Promise<string> {
    const mapped = mapOptimiseConversionToConversionPayload(query);
    if (mapped) {
      await this.conversionIngestService.upsertConversion(mapped, {
        adapter: 'postback',
        authoritative: false,
      });
      return 'OK';
    }
    return 'SKIPPED';
  }

  @Post('postback')
  async handlePostPostback(
    @Body() body: Record<string, unknown>,
    @Query() query: Record<string, unknown>,
  ): Promise<string> {
    const payload = { ...query, ...body };
    const mapped = mapOptimiseConversionToConversionPayload(payload);
    if (mapped) {
      await this.conversionIngestService.upsertConversion(mapped, {
        adapter: 'postback',
        authoritative: false,
      });
      return 'OK';
    }
    return 'SKIPPED';
  }
}
