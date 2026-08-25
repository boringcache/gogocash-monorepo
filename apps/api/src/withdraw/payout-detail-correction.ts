/**
 * Member-facing payout-detail correction (#Option A).
 *
 * Admin flags a reserved bank-transfer row as `awaiting_payout_details` and
 * names which snapshot fields are wrong. The member then submits replacement
 * identifiers. Amounts stay frozen; staff never type the customer's number.
 */
export const PAYOUT_CORRECTION_FIELDS = [
  'account_number',
  'account_name',
  'bank_name',
] as const;

export type PayoutCorrectionField = (typeof PAYOUT_CORRECTION_FIELDS)[number];

export function isPayoutCorrectionField(
  value: unknown,
): value is PayoutCorrectionField {
  return (PAYOUT_CORRECTION_FIELDS as readonly string[]).includes(
    String(value ?? '')
      .trim()
      .toLowerCase(),
  );
}

/**
 * Accept a JSON array, a comma-separated form field, or already-canonical
 * strings. Drops blanks and unknown tokens so a typo cannot invent a field.
 */
export function normalizePayoutCorrectionFields(
  value: unknown,
): PayoutCorrectionField[] {
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
  const unique: PayoutCorrectionField[] = [];
  for (const item of raw) {
    const canonical = String(item ?? '')
      .trim()
      .toLowerCase();
    if (isPayoutCorrectionField(canonical) && !unique.includes(canonical)) {
      unique.push(canonical);
    }
  }
  return unique;
}
