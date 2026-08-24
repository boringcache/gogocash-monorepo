import { SEEDED_COUNTRY_CODES } from "@gogocash/contracts";

import {
  canFetchForCountrySet,
  isHqCountrySet,
  type AdminCountrySet,
} from "@admin/auth/adminGeoScope";

/**
 * Seeded merchandising CMS markets. Same allowlist as web `CmsMarketScopeBar` /
 * `requireAdminCmsMarket`. Omit TH from the query so native stays compatible
 * with omit = Thailand.
 */
export const ADMIN_CMS_MARKETS: readonly string[] = SEEDED_COUNTRY_CODES;

export function withAdminCmsMarket(path: string, market?: string): string {
  const code = market?.trim().toUpperCase();
  if (!code || code === "TH" || !ADMIN_CMS_MARKETS.includes(code)) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}market=${encodeURIComponent(code)}`;
}

export function cmsMarketsForCountrySet(
  countrySet: AdminCountrySet | undefined,
): readonly string[] {
  if (isHqCountrySet(countrySet)) return ADMIN_CMS_MARKETS;
  return ADMIN_CMS_MARKETS.filter((code) => countrySet.includes(code));
}

export function defaultCmsMarket(
  countrySet: AdminCountrySet | undefined,
): string {
  const options = cmsMarketsForCountrySet(countrySet);
  if (options.includes("TH")) return "TH";
  return options[0] ?? "TH";
}

/**
 * Market to send on CMS GET/PUT, or null when the assignment is empty —
 * do not fetch, and do not fold that into Thailand.
 */
export function resolveAdminCmsMarket(
  countrySet: AdminCountrySet | undefined,
  requested?: string,
): string | null {
  if (!canFetchForCountrySet(countrySet)) return null;
  const options = cmsMarketsForCountrySet(countrySet);
  if (options.length === 0) return null;
  const code = requested?.trim().toUpperCase();
  if (code && options.includes(code)) return code;
  return defaultCmsMarket(countrySet);
}
