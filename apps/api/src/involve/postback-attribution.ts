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
/**
 * aff_sub was the explicit guest sentinel (`user_id:guest`) the app writes for a
 * logged-out click-out. Also unattributable, but EXPECTED — there is no account
 * to credit and no bug to chase. Kept apart from UNATTRIBUTED_LINK_REASON
 * because guest volume is ordinary traffic and would otherwise bury the
 * brand-has-no-mintable-link signal that reason exists to raise.
 */
export const UNATTRIBUTED_GUEST_REASON = 'unattributed_guest_click';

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
  // The mapper may have already set flag_reason (e.g. 'amount_out_of_range',
  // 'missing_merchant_id') before this guard runs. The quarantine reason always
  // wins as the primary `flag_reason`, but the prior reason is preserved for ops
  // review, exactly parallel to how `original_conversion_status` preserves the
  // pre-quarantine status. Only added when a prior reason actually existed, so
  // unflagged rows don't gain an undefined-valued key.
  //
  // `flag_reason` is NOT a machine-read field, and nothing matches these values
  // exactly — treat them as ops-facing labels. The one other writer,
  // `TransactionsService.flagTransaction`, $sets a free-text admin reason over
  // whatever is here, so an admin who flags a quarantined conversion REPLACES
  // the quarantine reason (it is not mirrored into `raw` — this branch only
  // captures a reason that existed before the quarantine, not one written
  // after). The machine verdict survives regardless, because that path never
  // touches `conversion_status`, which stays 'quarantined' and keeps the row
  // out of every balance query.
  const hasOriginalFlagReason = typeof payload.flag_reason === 'string';
  return {
    ...payload,
    conversion_status: QUARANTINE_STATUS,
    flagged: true,
    flag_reason: reason,
    raw: {
      ...rawBase,
      original_conversion_status: payload.conversion_status,
      ...(hasOriginalFlagReason
        ? { original_flag_reason: payload.flag_reason }
        : {}),
    },
  };
}
