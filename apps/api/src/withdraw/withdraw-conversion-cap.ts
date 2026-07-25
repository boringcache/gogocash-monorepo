// prod-readiness F7: single source of truth for a non-quest conversion's
// withdrawable net. The customer transaction display (listCheckWithdrawNew ->
// payoutNew) subtracts the system fee FIRST, then caps at the PER-OFFER
// max_cap (offer.max_cap ?? global fee.max_cap). The withdrawal balance GATE
// (checkWithdraw) previously capped at the flat GLOBAL fee.max_cap BEFORE the
// fee, so for any offer whose max_cap is below the global cap the gate
// over-credited the balance relative to what the display shows — letting a user
// withdraw more than they earned under the per-offer ceiling.
//
// This helper makes both paths compute the same value:
//   net = min(payout - payout * feeSystemPercent/100, maxCap)
// where maxCap is the per-offer cap (offer.max_cap ?? fee.max_cap).
//
// Quest rewards (`reward_conversion_quest`) are uncapped and fee-exempt and are
// handled by the caller, not here.
export function cappedConversionNet(
  payout: number,
  feeSystemPercent: number,
  maxCap: number,
): number {
  const safePayout = Number.isFinite(payout) ? payout : 0;
  const feePct = Number.isFinite(feeSystemPercent) ? feeSystemPercent : 0;
  const payoutAfterFee = safePayout - (safePayout * feePct) / 100;
  const cap = Number.isFinite(maxCap) ? maxCap : payoutAfterFee;
  return Math.min(payoutAfterFee, cap);
}
