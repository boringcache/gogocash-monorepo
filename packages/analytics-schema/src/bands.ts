/**
 * Bucket a money amount into a coarse range for analytics.
 *
 * PDPA-safe by design: exact withdraw/payout amounts are never sent to
 * PostHog — only the band. Non-finite or negative inputs collapse to
 * 'unknown' so a raw value can't leak through an unexpected path.
 */
export function amountBand(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
    return "unknown";
  }
  if (amount < 100) return "0-100";
  if (amount < 500) return "100-500";
  if (amount < 1000) return "500-1000";
  if (amount < 5000) return "1000-5000";
  return "5000+";
}

/**
 * Coarse referrer cohort for Ads/GA properties.
 *
 * Distinct id already identifies the referrer in PostHog; this band is a
 * 16-bucket property so destinations that mirror event props never need a
 * second subject's id. Never return the raw id.
 */
export function referrerCohortBand(
  referrerId: string | null | undefined,
): string {
  if (typeof referrerId !== "string") return "unknown";
  const hex = referrerId.trim().toLowerCase().replace(/[^0-9a-f]/g, "");
  if (!hex) return "unknown";
  return `r${hex.slice(-1)}`;
}
