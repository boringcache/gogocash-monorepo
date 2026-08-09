import { describe, expect, it } from "vitest";

import { resolveWithdrawAmountProblem } from "@mobile/withdraw/withdrawAmountProblem";

/**
 * The form used to answer an unusable amount with an em dash and nothing else.
 * localWithdrawFeePreview already knows exactly why it refused; the screen was
 * throwing that reason away, so a customer over their balance and a customer
 * under the minimum saw the identical blank line.
 */
describe("resolveWithdrawAmountProblem", () => {
  const AVAILABLE = 3180.24;
  const MINIMUM = 300;

  it("given a usable amount > then there is nothing to say", () => {
    expect(resolveWithdrawAmountProblem(undefined, AVAILABLE, MINIMUM)).toBeNull();
  });

  it("given more than the balance > then it names the balance", () => {
    expect(
      resolveWithdrawAmountProblem("insufficient_balance", AVAILABLE, MINIMUM),
    ).toEqual({ kind: "above_balance", available: AVAILABLE });
  });

  it("given less than the minimum > then it names the minimum", () => {
    expect(
      resolveWithdrawAmountProblem("below_minimum", AVAILABLE, MINIMUM),
    ).toEqual({ kind: "below_minimum", minimum: MINIMUM });
  });

  /**
   * An empty or half-typed box is not a mistake worth shouting about — the
   * customer is mid-keystroke. Silence is right here; it is only wrong when we
   * know what is wrong.
   */
  it("given an empty or unparseable box > then it stays quiet", () => {
    expect(
      resolveWithdrawAmountProblem("invalid_amount", AVAILABLE, MINIMUM),
    ).toBeNull();
  });

  it("given an unrecognised reason > then it stays quiet rather than guessing", () => {
    expect(
      resolveWithdrawAmountProblem("something_new", AVAILABLE, MINIMUM),
    ).toBeNull();
  });

  /**
   * The numbers are carried through untouched so the screen formats them with
   * the same helper as every other figure on the form.
   */
  it("given satang-level figures > then they are carried through unrounded", () => {
    expect(
      resolveWithdrawAmountProblem("insufficient_balance", 85.46, 50),
    ).toEqual({ kind: "above_balance", available: 85.46 });
    expect(
      resolveWithdrawAmountProblem("below_minimum", 85.46, 50),
    ).toEqual({ kind: "below_minimum", minimum: 50 });
  });
});
