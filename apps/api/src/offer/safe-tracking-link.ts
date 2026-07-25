import { BadRequestException } from '@nestjs/common';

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
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new BadRequestException(
      `${field} must be an absolute http or https URL`,
    );
  }
  if (url.username || url.password) {
    throw new BadRequestException(
      `${field} must not contain embedded credentials`,
    );
  }
  return trimmed;
}
