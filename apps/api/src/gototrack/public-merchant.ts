export interface PublicMerchant {
  merchant_id?: string;
  merchant_name?: string;
  brand_id?: string;
  brand_slug?: string;
  android_packages?: string[];
  domains?: string[];
  cashback_rate?: string;
  affiliate_network?: string;
  supported_platforms?: string[];
  enabled?: boolean;
}

/**
 * Client-facing merchant shape.
 *
 * An ALLOWLIST, not a denylist: the client needs the detection signals
 * (packages, domains) and display fields, but `offer_id` /
 * `network_merchant_id` are our affiliate-network identifiers and
 * `confidence_threshold` is our detection tuning — neither has a client use
 * now that the server derives the mint identity itself (see
 * `GototrackService.resolveMintIdentity`). Allowlisting means a field added to
 * the schema later is not silently published.
 */
export function toPublicMerchant(
  merchant: Record<string, unknown>,
): PublicMerchant {
  return {
    merchant_id: merchant.merchant_id as string | undefined,
    merchant_name: merchant.merchant_name as string | undefined,
    brand_id: merchant.brand_id as string | undefined,
    brand_slug: merchant.brand_slug as string | undefined,
    android_packages: merchant.android_packages as string[] | undefined,
    domains: merchant.domains as string[] | undefined,
    cashback_rate: merchant.cashback_rate as string | undefined,
    affiliate_network: merchant.affiliate_network as string | undefined,
    supported_platforms: merchant.supported_platforms as string[] | undefined,
    enabled: merchant.enabled as boolean | undefined,
  };
}
