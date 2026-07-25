import { Controller, Get, Post, Req, Body, Query } from '@nestjs/common';
import { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { ConversionIngestService } from 'src/involve/conversion-ingest.service';
import { mapAccesstradeConversionToConversionPayload } from './accesstrade.mappers';

@ApiTags('Accesstrade')
@Controller('accesstrade')
export class AccesstradeController {
  constructor(
    private readonly conversionIngestService: ConversionIngestService,
  ) {}

  @Get('postback')
  async handleGetPostback(@Query() query: Record<string, unknown>): Promise<string> {
    const mapped = mapAccesstradeConversionToConversionPayload(query);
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
    const mapped = mapAccesstradeConversionToConversionPayload(payload);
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
