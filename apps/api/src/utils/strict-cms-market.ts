import { BadRequestException } from '@nestjs/common';
import { parseIso2, SEEDED_COUNTRY_CODES } from '@gogocash/contracts';
import { type Market } from './market';

function parseRegisteredCmsMarket(
  value: unknown,
  registered: readonly string[] = SEEDED_COUNTRY_CODES,
): Market | undefined {
  const code = parseIso2(value);
  if (!code || !registered.includes(code)) return undefined;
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
  'market must be TH or a registered country';

export function parsePublicCountryQuery(
  country: string | undefined,
  registered: readonly string[] = SEEDED_COUNTRY_CODES,
): StrictCmsRead {
  if (country === undefined || country.trim() === '') {
    return { kind: 'th' };
  }
  const code = parseRegisteredCmsMarket(country, registered);
  if (!code) return { kind: 'empty' };
  if (code === 'TH') return { kind: 'th' };
  return { kind: 'market', code };
}

/**
 * Admin `?market=` for banner/popup writes and GETs.
 *
 * Seeded tenants (compiled four + ID/SG/MY/MM) plus any later Create country
 * row. TW/unregistered stay invalid so they cannot overwrite Thai art.
 * Do not reuse auth `requireWriteMarketCode` — that helper accepts any ISO-2.
 */
export function parseAdminCmsMarketQuery(
  market: string | undefined,
  registered: readonly string[] = SEEDED_COUNTRY_CODES,
): AdminCmsMarket | { kind: 'invalid' } {
  if (market === undefined || market.trim() === '') {
    return { kind: 'th' };
  }
  const code = parseRegisteredCmsMarket(market, registered);
  if (!code) return { kind: 'invalid' };
  if (code === 'TH') return { kind: 'th' };
  return { kind: 'market', code };
}

export function requireAdminCmsMarket(
  market: string | undefined,
  registered: readonly string[] = SEEDED_COUNTRY_CODES,
): AdminCmsMarket {
  const parsed = parseAdminCmsMarketQuery(market, registered);
  if (parsed.kind === 'invalid') {
    throw new BadRequestException(ADMIN_CMS_MARKET_REQUIRED_MESSAGE);
  }
  return parsed;
}
