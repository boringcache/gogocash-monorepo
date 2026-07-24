import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { FirebaseAuthGuard } from 'src/auth/firebase-auth.guard';
import { RateLimitGuard } from 'src/auth/rate-limit.guard';
import { RateLimit } from 'src/auth/rate-limit.decorator';
import { RequestDataExportDto } from './dto/request-data-export.dto';
import { RecordConsentDto } from './dto/record-consent.dto';
import { PdpaExportService } from './pdpa-export.service';
import { PdpaConsentService } from './pdpa-consent.service';

@ApiTags('pdpa')
@Controller('pdpa')
export class PdpaController {
  constructor(
    private readonly exportService: PdpaExportService,
    private readonly consentService: PdpaConsentService,
  ) {}

  /**
   * PDPA consent capture (prod-readiness F13). Public: cookie/tracking consent
   * is recorded for anonymous visitors too, keyed by the client's per-install
   * consentId. Rate-limited to stop anonymous consent-record flooding. userId
   * is only populated if an optional-auth layer sets req.user (none today), so
   * the record is anonymous-by-consentId for now — linking a signed-in user is
   * a follow-up (needs optional auth on this public route).
   */
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, max: 20 })
  @Post('consent')
  recordConsent(@Req() req: Request, @Body() body: RecordConsentDto) {
    const user = req['user'] as { sub?: string } | undefined;
    return this.consentService.recordConsent(body, user?.sub);
  }

  /**
   * Session-bound data export. Subject is always req.user.sub — any body id
   * fields are ignored (DTO only allows locale).
   */
  @UseGuards(FirebaseAuthGuard)
  @ApiSecurity('access-token')
  @ApiBearerAuth()
  @Post('data-export')
  requestDataExport(@Req() req: Request, @Body() body: RequestDataExportDto) {
    const user = req['user'] as { sub?: string };
    const userId = user?.sub;
    if (!userId) {
      throw new Error('Authenticated subject missing');
    }
    return this.exportService.requestDataExport(userId, body.locale ?? 'en');
  }
}
