import {
  projectBrandPresentation,
  projectIntegrationWithBrandPresentation,
} from './brand-presentation';
import type { Brand } from './schemas/brand.schema';
import type { Offer } from '../offer/schemas/offer.schema';

describe('Brand presentation projection', () => {
  const originalPublicBaseUrl = process.env.R2_PUBLIC_BASE_URL;

  afterEach(() => {
    if (originalPublicBaseUrl === undefined) {
      delete process.env.R2_PUBLIC_BASE_URL;
    } else {
      process.env.R2_PUBLIC_BASE_URL = originalPublicBaseUrl;
    }
  });

  it('keeps only the configured staging R2 origin and rejects partner media', () => {
    process.env.R2_PUBLIC_BASE_URL = 'https://media-staging.gogocash.co';

    const projected = projectBrandPresentation({
      logo: 'https://partner.example/logo.png',
      logo_asset: { url: 'https://media-staging.gogocash.co/brands/logo.png' },
      logo_circle: 'https://partner.example/circle.png',
      banner: 'https://partner.example/banner.png',
    } as Brand);

    expect(projected.logo).toBe(
      'https://media-staging.gogocash.co/brands/logo.png',
    );
    expect(projected.logo_circle).toBe('');
    expect(projected.banner).toBe('');
  });

  it('drops provider copy and raw assets while preserving canonical Brand media', () => {
    delete process.env.R2_PUBLIC_BASE_URL;
    const result = projectIntegrationWithBrandPresentation(
      {
        brand_name: 'GoGo-owned Acme',
        logo: 'https://media.gogocash.co/brands/acme.png',
        logo_asset: { url: 'https://media.gogocash.co/brands/acme.png' },
      } as Brand,
      {
        _id: 'offer-1',
        tracking_link: 'https://partner.example/track',
        partner_display_name: 'Provider Acme',
        partner_description: 'Private provider copy',
        logo: 'https://partner.example/logo.png',
        logo_asset: { url: 'https://partner.example/logo.png' },
        banner_asset: { url: 'https://partner.example/banner.png' },
      } as unknown as Offer,
    ) as unknown as Record<string, unknown>;

    expect(result.logo).toBe('https://media.gogocash.co/brands/acme.png');
    expect(result.tracking_link).toBe('https://partner.example/track');
    expect(result.partner_display_name).toBeUndefined();
    expect(result.partner_description).toBeUndefined();
    expect(result.logo_asset).toEqual({
      url: 'https://media.gogocash.co/brands/acme.png',
    });
    expect(result.banner_asset).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain('partner.example/logo.png');
    expect(JSON.stringify(result)).not.toContain('Private provider copy');
  });
});
