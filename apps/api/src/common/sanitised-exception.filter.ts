import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { sanitiseLogUrl } from './sanitise-log-url';

/**
 * Global exception filter that returns a stable, sanitised error envelope
 * to clients while preserving full stack + context in server logs.
 *
 * Why: previously every controller wrapped errors with the upstream SDK
 * message (e.g. raw Mongoose / Firebase / Stripe errors), which leaks
 * library versions, query shapes, and sometimes internal IDs to attackers
 * probing endpoints. Clients now see a curated `{ statusCode, message }`
 * with a request id for support correlation.
 *
 * Structured passthrough: a small allowlist of APP-AUTHORED error codes may
 * additionally surface a curated `code` plus a numbers-only `reference_counts`
 * object, so deliberate domain errors (e.g. "category is referenced by N
 * offers") can drive UI without reopening the generic leak surface. Every
 * new code must be added here explicitly, and only numeric detail values pass.
 */

/**
 * Codes that mean "429, try again later" and may carry `retry_after_seconds`.
 *
 * Both reach the client as a bare 429, and the bare status cannot tell them
 * apart — yet the remedy is opposite: `RATE_LIMITED` is our own per-member
 * RateLimitGuard budget (widen it), `PROVIDER_RATE_LIMITED` is Involve's cap
 * surfaced by the mint (page about the provider). The customer app splits its
 * error-tracking fingerprint on exactly this code (#1243), so both must
 * survive the sanitiser or the two causes collapse into one untriageable issue.
 */
const RATE_LIMIT_ERROR_CODES = new Set<string>([
  'RATE_LIMITED',
  'PROVIDER_RATE_LIMITED',
]);

/** App-authored error codes whose `code` may reach the client. */
const ALLOWED_ERROR_CODES = new Set<string>([
  'POLICY_CATEGORY_REFERENCED',
  'WITHDRAW_METHOD_DUPLICATE',
  ...RATE_LIMIT_ERROR_CODES,
]);

/** Only a flat object whose values are all finite numbers is surfaced. */
function safeReferenceCounts(
  value: unknown,
): Record<string, number> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return undefined;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return undefined;
  const out: Record<string, number> = {};
  for (const [key, raw] of entries) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
    out[key] = raw;
  }
  return out;
}

/** A rate-limit retry hint is integer seconds, bounded by the guard's 1h max. */
function safeRetryAfterSeconds(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return Math.min(Math.ceil(value), 60 * 60);
}

@Catch()
export class SanitisedExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(SanitisedExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const safeUrl = sanitiseLogUrl(request.url);

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    // Preserve HttpException messages (these are intentional, e.g. "Invalid
    // OTP", "Missing token") but never leak generic Error.message — those
    // come from upstream SDKs and may include internals.
    const safeMessage = (() => {
      if (exception instanceof HttpException) {
        const body = exception.getResponse();
        if (typeof body === 'string') return body;
        if (typeof body === 'object' && body !== null) {
          const m = (body as { message?: unknown }).message;
          if (typeof m === 'string') return m;
          if (Array.isArray(m)) return m.join(', ');
        }
        return exception.message || 'Request failed';
      }
      return 'Internal server error';
    })();

    // Curated structured passthrough for app-authored domain errors only.
    const structured = (() => {
      if (!(exception instanceof HttpException)) return {};
      const body = exception.getResponse();
      if (typeof body !== 'object' || body === null) return {};
      const code = (body as { code?: unknown }).code;
      if (typeof code !== 'string' || !ALLOWED_ERROR_CODES.has(code)) return {};
      const referenceCounts =
        code === 'POLICY_CATEGORY_REFERENCED'
          ? safeReferenceCounts(
              (body as { reference_counts?: unknown }).reference_counts,
            )
          : undefined;
      const retryAfterSeconds = RATE_LIMIT_ERROR_CODES.has(code)
        ? safeRetryAfterSeconds(
            (body as { retry_after_seconds?: unknown }).retry_after_seconds,
          )
        : undefined;
      return {
        code,
        ...(referenceCounts ? { reference_counts: referenceCounts } : {}),
        ...(retryAfterSeconds
          ? { retry_after_seconds: retryAfterSeconds }
          : {}),
      };
    })();

    this.logger.error(
      `${request.method} ${safeUrl} → ${status}: ${
        exception instanceof Error ? exception.message : String(exception)
      }`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json({
      statusCode: status,
      message: safeMessage,
      ...structured,
      timestamp: new Date().toISOString(),
      path: safeUrl,
    });
  }
}
