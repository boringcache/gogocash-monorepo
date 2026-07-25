/**
 * Inbound attribution guard.
 *
 * A postback tells us "user X bought something". The only thing binding that
 * claim to a real click is the `aff_sub` we baked into the tracking link at
 * mint time — and the caller controls that string. The `Deeplink` collection
 * is the record of every mint we actually issued, so a postback whose
 * (user, offer) pair has no mint is unattributable: either the mint predates
 * this check, or the claim is forged.
 *
 * Such rows are QUARANTINED, not dropped: the row persists for ops review but
 * carries a `conversion_status` that no balance query matches, so it can never
 * reach a withdrawable balance on its own.
 */
export const QUARANTINE_STATUS = 'quarantined';
/** aff_sub parsed to a user, but we never minted a link for that user+offer. */
export const UNMATCHED_ATTRIBUTION_REASON = 'unmatched_attribution';
/** aff_sub carried no user at all — the signature of a hand-pasted partner
 * link (see "Interaction with admin-pasted tracking links"). Split from the
 * above so ops can triage "possible forgery" apart from "brand has no
 * mintable link yet", which are very different follow-ups. */
export const UNATTRIBUTED_LINK_REASON = 'unattributed_manual_link';

export function applyAttributionQuarantine(
  payload: Record<string, unknown>,
  matched: boolean,
  reason: string = UNMATCHED_ATTRIBUTION_REASON,
): Record<string, unknown> {
  if (matched) {
    return payload;
  }
  const rawBase =
    payload.raw &&
    typeof payload.raw === 'object' &&
    !Array.isArray(payload.raw)
      ? (payload.raw as Record<string, unknown>)
      : {};
  return {
    ...payload,
    conversion_status: QUARANTINE_STATUS,
    flagged: true,
    flag_reason: reason,
    raw: {
      ...rawBase,
      original_conversion_status: payload.conversion_status,
    },
  };
}
