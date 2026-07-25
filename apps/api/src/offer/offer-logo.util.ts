/** Admin "Logo" uploads land on desktop/mobile; legacy Involve rows still use `logo`. */
export type OfferLogoFields = {
  logo_desktop?: string;
  logo_mobile?: string;
  logo_circle?: string;
  logo?: string;
  /** Used only to avoid treating a banner duplicate stored in logo_circle as a card logo. */
  banner?: string;
  banner_mobile?: string;
};

function trimRef(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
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
export function resolvePublicOfferLogo(offer: OfferLogoFields): string {
  const desktop = trimRef(offer.logo_desktop);
  const mobile = trimRef(offer.logo_mobile);
  const circle = trimRef(offer.logo_circle);
  const legacy = trimRef(offer.logo);
  const banner = trimRef(offer.banner);
  const bannerMobile = trimRef(offer.banner_mobile);

  // 1) Prefer non-Drive admin square uploads on desktop/mobile.
  if (desktop && !isBareDriveFileId(desktop)) return desktop;
  if (mobile && !isBareDriveFileId(mobile)) return mobile;

  // 2) Legacy Drive: square lived in logo_circle (skip when it is a banner copy).
  if (circle && !isBannerDuplicate(circle, banner, bannerMobile)) {
    return circle;
  }

  // 3) Remaining fallbacks — still skip banner duplicates.
  for (const value of [desktop, mobile, circle, legacy]) {
    if (value && !isBannerDuplicate(value, banner, bannerMobile)) {
      return value;
    }
  }
  return '';
}
