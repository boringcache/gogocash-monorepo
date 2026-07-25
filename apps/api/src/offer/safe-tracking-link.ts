import { BadRequestException } from '@nestjs/common';

/** True when `url`'s protocol is plain http(s), never a credential-embedding scheme like `javascript:` or `intent:`. */
function hasSafeTrackingProtocol(url: URL): boolean {
  return url.protocol === 'https:' || url.protocol === 'http:';
}

/** True when `url` carries a `user:pass@host` component. */
function hasEmbeddedCredentials(url: URL): boolean {
  return Boolean(url.username || url.password);
}

/**
 * Shared predicate behind both tracking-link guards in this directory: only
 * an absolute http(s) URL with no embedded credentials may be treated as
 * safe. `assertSafeTrackingLink` (write-time gate, below) and
 * `safeCouponDestination` (offer.service.ts's read-time filter) both parse
 * with `new URL()` and apply this exact rule — one throwing, one returning
 * null — so the rule itself lives here once.
 */
export function safeTrackingUrlOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return hasSafeTrackingProtocol(url) && !hasEmbeddedCredentials(url)
      ? trimmed
      : null;
  } catch {
    return null;
  }
}

/**
 * Single write-time gate for `Offer.tracking_link`.
 *
 * Mirrors the app-side `safeHttpUrl` guard (apps/app/src/api/safeHttpUrl.ts)
 * and the existing read-time `safeCouponDestination` filter
 * (offer.service.ts) — only an absolute http(s) URL with no embedded
 * credentials may persist. Filtering only on read leaves a hostile value
 * persisted for every other reader that projects tracking_link raw
 * (point.service.ts, brand.service.ts), so both admin write paths
 * (`PATCH /admin/update-offer/:id` and `POST /offer`) must reject an unsafe
 * value before it is ever saved.
 */
export function assertSafeTrackingLink(
  value: string,
  field = 'tracking_link',
): string {
  const trimmed = value.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new BadRequestException(
      `${field} must be an absolute http or https URL`,
    );
  }
  if (!hasSafeTrackingProtocol(url)) {
    throw new BadRequestException(
      `${field} must be an absolute http or https URL`,
    );
  }
  if (hasEmbeddedCredentials(url)) {
    throw new BadRequestException(
      `${field} must not contain embedded credentials`,
    );
  }
  return trimmed;
}
