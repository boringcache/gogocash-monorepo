/**
 * Country registry (Country OS Phase 3).
 *
 * Launch and payout brakes stay on `market_availability`. This document is
 * identity only: ISO-2, display name, timezone, locale ids this binary can
 * serve, closed payout rails, and fee lane. Create country inserts a row.
 * It does not compile a new binary, add GCash/MoMo, or ship a locale pack.
 *
 * Unknown iso2 is fail-closed (not launched), never folded to TH on read.
 */

export const COUNTRY_FEE_LANES = ["USD", "THB"] as const;
export type CountryFeeLane = (typeof COUNTRY_FEE_LANES)[number];

/** Locales this binary actually ships. Phase 4 adds packs as data. */
export const COUNTRY_LOCALE_IDS = ["en", "th", "vi"] as const;
export type CountryLocaleId = (typeof COUNTRY_LOCALE_IDS)[number];

export const COUNTRY_PAYOUT_RAILS = ["bank", "promptpay", "crypto"] as const;
export type CountryPayoutRail = (typeof COUNTRY_PAYOUT_RAILS)[number];

export type CountryRecord = {
  iso2: string;
  name: string;
  timezone: string;
  locale_ids: CountryLocaleId[];
  payout_rails: CountryPayoutRail[];
  fee_lane: CountryFeeLane;
};

/**
 * Compiled seed for the four launch markets. Boot inserts these when the
 * collection is empty. Create country does not replace this list — it
 * appends a row.
 */
export const COMPILED_COUNTRIES: readonly CountryRecord[] = [
  {
    iso2: "TH",
    name: "Thailand",
    timezone: "Asia/Bangkok",
    locale_ids: ["en", "th"],
    payout_rails: ["bank", "promptpay", "crypto"],
    fee_lane: "THB",
  },
  {
    iso2: "VN",
    name: "Vietnam",
    timezone: "Asia/Ho_Chi_Minh",
    locale_ids: ["en", "vi"],
    payout_rails: ["crypto"],
    fee_lane: "USD",
  },
  {
    iso2: "PH",
    name: "Philippines",
    timezone: "Asia/Manila",
    locale_ids: ["en"],
    payout_rails: ["crypto"],
    fee_lane: "USD",
  },
  {
    iso2: "LA",
    name: "Laos",
    timezone: "Asia/Vientiane",
    locale_ids: ["en"],
    payout_rails: ["crypto"],
    fee_lane: "USD",
  },
];

/** Compiled seed ISO-2 codes, in seed order. Runtime lists come from the registry. */
export const COMPILED_COUNTRY_CODES: readonly string[] = COMPILED_COUNTRIES.map(
  (country) => country.iso2,
);

export function countryByIso2(
  iso2: string,
  countries: readonly CountryRecord[] = COMPILED_COUNTRIES,
): CountryRecord | undefined {
  return countries.find((country) => country.iso2 === iso2);
}

export function countryLabel(
  iso2: string,
  countries: readonly CountryRecord[] = COMPILED_COUNTRIES,
): string {
  return countryByIso2(iso2, countries)?.name ?? iso2;
}

export const COUNTRY_ALREADY_EXISTS_MESSAGE =
  "A country with this ISO-2 already exists.";

export const COUNTRY_UNKNOWN_LOCALE_MESSAGE =
  "locale_ids must be locales this binary ships (en, th, vi). Create country does not ship a pack.";

export const COUNTRY_UNKNOWN_PAYOUT_RAIL_MESSAGE =
  "payout_rails must be bank, promptpay, or crypto. GCash/MoMo wait on the local-fiat payout trigger.";

export function isCountryFeeLane(value: unknown): value is CountryFeeLane {
  return (
    typeof value === "string" &&
    (COUNTRY_FEE_LANES as readonly string[]).includes(value)
  );
}

export function isCountryLocaleId(value: unknown): value is CountryLocaleId {
  return (
    typeof value === "string" &&
    (COUNTRY_LOCALE_IDS as readonly string[]).includes(value)
  );
}

export function isCountryPayoutRail(
  value: unknown,
): value is CountryPayoutRail {
  return (
    typeof value === "string" &&
    (COUNTRY_PAYOUT_RAILS as readonly string[]).includes(value)
  );
}

export function isIso2(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{2}$/.test(value.trim());
}

export function parseIso2(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : undefined;
}
