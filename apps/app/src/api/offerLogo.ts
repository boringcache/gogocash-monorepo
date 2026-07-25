/** Mirror apps/api/src/offer/offer-logo.util.ts for client-side offer media. */
export type OfferLogoFields = {
  logo_desktop?: string;
  logo_mobile?: string;
  logo_circle?: string;
  logo?: string;
  banner?: string;
  banner_mobile?: string;
};

function trimRef(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Bare Google Drive file ids (legacy admin media) — not https URLs or paths. */
function isBareDriveFileId(value: string): boolean {
  return /^[A-Za-z0-9_-]{10,}$/.test(value);
}

function isBannerDuplicate(
  value: string,
  banner: string,
  bannerMobile: string,
): boolean {
  return Boolean(value && (value === banner || value === bannerMobile));
}

/**
 * Public/customer card logo (admin "Logo Square (1:1)"):
 * - New admin uploads: square art on logo_desktop / logo_mobile (https media hosts).
 * - Legacy Drive rows: wide wordmarks on logo_desktop; the 1:1 tile is logo_circle.
 * Never return the shop banner when it was mirrored into logo_circle.
 */
export function resolvePublicOfferLogo(offer: OfferLogoFields): string | undefined {
  const desktop = trimRef(offer.logo_desktop);
  const mobile = trimRef(offer.logo_mobile);
  const circle = trimRef(offer.logo_circle);
  const legacy = trimRef(offer.logo);
  const banner = trimRef(offer.banner);
  const bannerMobile = trimRef(offer.banner_mobile);

  if (desktop && !isBareDriveFileId(desktop)) return desktop;
  if (mobile && !isBareDriveFileId(mobile)) return mobile;

  if (circle && !isBannerDuplicate(circle, banner, bannerMobile)) {
    return circle;
  }

  for (const value of [desktop, mobile, circle, legacy]) {
    if (value && !isBannerDuplicate(value, banner, bannerMobile)) {
      return value;
    }
  }
  return undefined;
}

/** Shop hero: dedicated banner first, then admin "Brand cover" (logo_circle). */
export function resolveShopPageBannerUri(offer: {
  banner?: string;
  banner_mobile?: string;
  logo_circle?: string;
}): string | undefined {
  const value =
    offer.banner?.trim() ||
    offer.banner_mobile?.trim() ||
    offer.logo_circle?.trim() ||
    "";
  return value || undefined;
}
