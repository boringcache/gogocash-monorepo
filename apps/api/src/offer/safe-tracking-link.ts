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
 * Write-time gate for `Offer.tracking_link` on the ADMIN write paths —
 * `PATCH /admin/update-offer/:id` and `POST /offer`. Only an absolute http(s)
 * URL with no embedded credentials may persist through them.
 *
 * NOT a single gate for the field, and do not describe it as one. Four
 * partner-feed writers bypass this entirely and account for most
 * `tracking_link` writes:
 *   - admin/commission-management/commission-management.service.ts (`$set: patch`
 *     straight from `provider.refreshOffer`)
 *   - accesstrade/accesstrade.mappers.ts
 *   - optimise/optimise.mappers.ts
 *   - involve-xtra/involve-xtra.mappers.ts
 *
 * THE READ-SIDE GATES ARE LOAD-BEARING — DO NOT DELETE THEM AS REDUNDANT.
 * `safeHttpUrl` (apps/app/src/api/safeHttpUrl.ts) is the last check before
 * `Linking.openURL` and the only one every write path sits behind;
 * `safeCouponDestination` (offer.service.ts) is a narrower read gate on the
 * coupon shape. This function is defence for the one writer with a human in
 * the loop, not a replacement for either.
 *
 * The durable fix is a gate at the schema or shared-mapper layer, so every
 * writer is behind it by construction. Until that lands, all three stay.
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
