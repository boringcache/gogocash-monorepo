import { BadRequestException } from '@nestjs/common';
import { COMPILED_COUNTRY_CODES, parseIso2 } from '@gogocash/contracts';
import { type Market } from './market';

function parseCompiledMarket(value: unknown): Market | undefined {
  const code = parseIso2(value);
  if (!code || !COMPILED_COUNTRY_CODES.includes(code)) return undefined;
  return code;
}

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
  const code = parseCompiledMarket(country);
  if (!code) return { kind: 'empty' };
  if (code === 'TH') return { kind: 'th' };
  return { kind: 'market', code };
}

/**
 * Admin `?market=` for banner/popup writes and GETs.
 *
 * Compiled-four only, so TW/SG/SEA keep today's Thai artwork. Do not reuse
 * auth `requireWriteMarketCode` — that helper accepts any ISO-2.
 */
export function parseAdminCmsMarketQuery(
  market: string | undefined,
): AdminCmsMarket | { kind: 'invalid' } {
  if (market === undefined || market.trim() === '') {
    return { kind: 'th' };
  }
  const code = parseCompiledMarket(market);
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
