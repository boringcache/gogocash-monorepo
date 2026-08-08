import { Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { RateLimit } from '../../auth/rate-limit.decorator';
import { RateLimitGuard } from '../../auth/rate-limit.guard';
import {
  ADMIN_REFRESH_COOKIE,
  buildAdminRefreshClearCookie,
  buildAdminRefreshCookie,
} from './admin-session-cookie';
import { AdminSessionService } from './admin-session.service';

/**
 * Admin session lifecycle. Mounted at `/admin/session` so it matches
 * ADMIN_REFRESH_COOKIE_PATH — the cookie is path-scoped, so the browser only
 * attaches it to these two routes and never to ordinary admin API calls.
 *
 * Intentionally carries NO admin auth guard. The refresh cookie IS the
 * credential here, and by design the caller's access token has usually just
 * expired — requiring a valid one would make the endpoint useless. Rate limited
 * instead, because it is unauthenticated and reachable.
 */
@ApiTags('Admin session')
@Controller('admin/session')
export class AdminSessionController {
  constructor(private readonly sessions: AdminSessionService) {}

  /**
   * Never infer `secure` from a request header. `X-Forwarded-Proto` and friends
   * are attacker-supplied, so trusting one would let a caller downgrade the
   * cookie to plaintext. Server configuration only.
   */
  private get useSecureCookies(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, max: 20 })
  @ApiOperation({
    summary:
      'Exchange the httpOnly refresh cookie for a new short-lived access token.',
  })
  @Post('refresh')
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const presented = (request.cookies as Record<string, string> | undefined)?.[
      ADMIN_REFRESH_COOKIE
    ];

    let tokens;
    try {
      tokens = await this.sessions.refresh(presented ?? '');
    } catch (error) {
      // A rejected refresh means this browser's cookie is worthless. Clear it,
      // so the SPA sees a clean signed-out state instead of retrying against a
      // credential that can never succeed.
      const cleared = buildAdminRefreshClearCookie({
        secure: this.useSecureCookies,
      });
      response.cookie(cleared.name, cleared.value, cleared.options);
      throw error;
    }

    const rotated = buildAdminRefreshCookie(tokens.refreshToken, {
      secure: this.useSecureCookies,
    });
    response.cookie(rotated.name, rotated.value, rotated.options);

    // Only the access token crosses into JavaScript. The refresh token exists
    // solely in the Set-Cookie header and is never present in a response body.
    return {
      token: tokens.accessToken,
      expires_in: tokens.refreshTtlSeconds,
    };
  }

  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, max: 20 })
  @ApiOperation({ summary: 'Clear the admin refresh cookie for this browser.' })
  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    // Unconditional and unauthenticated on purpose: signing out must work from
    // a broken or already-expired session. Clearing a cookie that is absent or
    // invalid is a no-op, so there is nothing to protect here.
    //
    // This ends the session for THIS BROWSER only. Ending it everywhere is a
    // session_version bump on the stored row — see AdminSessionService.refresh.
    const cleared = buildAdminRefreshClearCookie({
      secure: this.useSecureCookies,
    });
    response.cookie(cleared.name, cleared.value, cleared.options);
    return { ok: true };
  }
}
