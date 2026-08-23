import { BadRequestException } from '@nestjs/common';
import { parseMarketListFilter, type Market } from './market';

/**
 * Public CMS country query (home banners, app-open popups).
 *
 * Distinct from `toMarket` (folds unknown → TH) and from
 * `findMarketContentDocument` (ladders VN → TH). Campaign artwork must not
 * leak across a border. Old clients omit the query and keep seeing Thailand.
 */
export type StrictCmsRead =
  { kind: 'th' } | { kind: 'market'; code: Market } | { kind: 'empty' };

export type AdminCmsMarket =
  { kind: 'th' } | { kind: 'market'; code: Exclude<Market, 'TH'> };

export const ADMIN_CMS_MARKET_REQUIRED_MESSAGE =
  'market must be one of TH, VN, PH, LA';

export function parsePublicCountryQuery(
  country: string | undefined,
): StrictCmsRead {
  if (country === undefined || country.trim() === '') {
    return { kind: 'th' };
  }
  const code = parseMarketListFilter(country);
  if (!code) return { kind: 'empty' };
  if (code === 'TH') return { kind: 'th' };
  return { kind: 'market', code };
}

/**
 * Admin `?market=` for banner/popup writes and GETs.
 *
 * Uses `parseMarketListFilter` / `WITHDRAW_MARKETS`. Do not reuse auth
 * `requireWriteMarketCode` — that helper accepts any ISO-2 (`TW`, `SG`).
 */
export function parseAdminCmsMarketQuery(
  market: string | undefined,
): AdminCmsMarket | { kind: 'invalid' } {
  if (market === undefined || market.trim() === '') {
    return { kind: 'th' };
  }
  const code = parseMarketListFilter(market);
  if (!code) return { kind: 'invalid' };
  if (code === 'TH') return { kind: 'th' };
  return { kind: 'market', code };
}

export function requireAdminCmsMarket(
  market: string | undefined,
): AdminCmsMarket {
  const parsed = parseAdminCmsMarketQuery(market);
  if (parsed.kind === 'invalid') {
    throw new BadRequestException(ADMIN_CMS_MARKET_REQUIRED_MESSAGE);
  }
  return parsed;
}
