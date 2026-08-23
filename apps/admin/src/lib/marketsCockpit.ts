/**
 * Markets cockpit helpers (Country OS Phase 0).
 *
 * Parse ISO2 the same way as list filters: unknown values are dropped, never
 * folded to TH. Occupancy and CMS deep links stay on existing GET surfaces.
 */
import { BANNER_SLOT_IDS, type BannerData } from "@/types/banner";
import { getBannerSlotRowFields } from "@/lib/bannerSlotStatus";
import { parseIso2 } from "@gogocash/contracts";

import { type MarketFilter } from "@/lib/marketFilter";

/**
 * Unknown ISO-2 is kept, never folded to TH. A two-letter code that is
 * not yet in the registry still reaches the country page, which fail-closes
 * chrome/layout writes this binary does not compile.
 */
export function parseMarketCockpitIso2(
  iso2: string | string[] | undefined,
): string | undefined {
  const raw = Array.isArray(iso2) ? iso2[0] : iso2;
  return parseIso2(raw);
}

export function marketCockpitHref(iso2: string): string {
  return `/markets/${iso2}`;
}

export function marketCmsHrefs(market: MarketFilter): {
  banners: string;
  popups: string;
  topBrands: string;
  landingRails: string;
  fee: string;
  legal: string;
} {
  return {
    banners: `/banner?market=${market}`,
    popups: `/banner/modal-popups?market=${market}`,
    topBrands: "/brands?tab=top-brands",
    landingRails: "/brands?tab=landing-rails",
    fee: "/fee",
    legal: "/legal",
  };
}

/** Artwork-bearing home-hero slots (1–5). Empty / missing doc → 0, not TH. */
export function occupiedHomeBannerSlotCount(
  data: BannerData | null | undefined,
): number {
  if (!data) return 0;
  return BANNER_SLOT_IDS.filter(
    (slot) => getBannerSlotRowFields(data, slot).hasImage,
  ).length;
}

export const HOME_BANNER_SLOT_TOTAL = BANNER_SLOT_IDS.length;
