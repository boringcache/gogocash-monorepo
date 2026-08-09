/**
 * Why the entered amount cannot be withdrawn, in a shape the form can say out
 * loud.
 *
 * `localWithdrawFeePreview` already refuses an unusable amount and says why,
 * but the screen only read the success case — so every refusal collapsed into
 * the same em dash on "You will receive". A customer over their balance and a
 * customer under the minimum were shown an identical blank line and left to
 * guess which.
 *
 * The numbers travel untouched so the screen formats them with the same helper
 * as every other figure on the form.
 */

export type WithdrawAmountProblem =
  | { kind: "above_balance"; available: number }
  | { kind: "below_minimum"; minimum: number }
  | null;

export function resolveWithdrawAmountProblem(
  reason: string | undefined,
  available: number,
  minWithdraw: number,
): WithdrawAmountProblem {
  if (reason === "insufficient_balance") {
    return { kind: "above_balance", available };
  }
  if (reason === "below_minimum") {
    return { kind: "below_minimum", minimum: minWithdraw };
  }
  /*
    Everything else stays quiet on purpose. `invalid_amount` covers an empty or
    half-typed box — the customer is mid-keystroke, not mistaken — and an
    unrecognised reason is better met with silence than a guess.
  */
  return null;
}
