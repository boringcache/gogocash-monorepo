import { describe, expect, it } from "vitest";

import {
  resolveMyCashbackInclusionAmount,
  resolveWithdrawReceiveTotalTHB,
} from "@mobile/withdraw/mycashbackWithdrawInclusion";

describe("mycashbackWithdrawInclusion > given #1159 examples", () => {
  it("given MCB ON and equal/greater MCB > then includes amount matching GGC", () => {
    expect(resolveMyCashbackInclusionAmount(80, 100, true)).toBe(80);
  });

  it("given MCB ON and MCB less than GGC > then includes full available MCB", () => {
    expect(resolveMyCashbackInclusionAmount(100, 50, true)).toBe(50);
  });

  it("given MCB OFF > then includes 0", () => {
    expect(resolveMyCashbackInclusionAmount(100, 50, false)).toBe(0);
  });

  it("given receive totals > then adds MCB on top of GGC you-will-receive", () => {
    // Example 1: GGC 80 − fee 20 = 60 receive from preview; + MCB 80 → 140
    expect(resolveWithdrawReceiveTotalTHB(60, 80)).toBe(140);
    // Example 2: 100 − 20 = 80 + 50 → 130
    expect(resolveWithdrawReceiveTotalTHB(80, 50)).toBe(130);
    // Example 3: OFF
    expect(resolveWithdrawReceiveTotalTHB(80, 0)).toBe(80);
  });
});

describe("mycashbackWithdrawInclusion > given non-finite or empty inputs", () => {
  it("given NaN/null/negative available MCB > then returns 0 even when toggle is on", () => {
    expect(resolveMyCashbackInclusionAmount(80, Number.NaN, true)).toBe(0);
    expect(resolveMyCashbackInclusionAmount(80, null, true)).toBe(0);
    expect(resolveMyCashbackInclusionAmount(80, undefined, true)).toBe(0);
    expect(resolveMyCashbackInclusionAmount(80, -10, true)).toBe(0);
    expect(
      resolveMyCashbackInclusionAmount(80, Number.POSITIVE_INFINITY, true),
    ).toBe(0);
  });

  it("given non-positive GGC withdraw amount > then returns 0", () => {
    expect(resolveMyCashbackInclusionAmount(0, 50, true)).toBe(0);
    expect(resolveMyCashbackInclusionAmount(-1, 50, true)).toBe(0);
    expect(resolveMyCashbackInclusionAmount(Number.NaN, 50, true)).toBe(0);
  });

  it("given non-finite receive inputs > then treats them as 0", () => {
    expect(resolveWithdrawReceiveTotalTHB(Number.NaN, 50)).toBe(50);
    expect(resolveWithdrawReceiveTotalTHB(60, Number.NaN)).toBe(60);
    expect(
      resolveWithdrawReceiveTotalTHB(
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
      ),
    ).toBe(0);
  });

  it("given toggle on but inclusion resolves to 0 > then receive total stays GGC-only", () => {
    // Mirrors CustomerMoneyActionScreen: include_mycashback must stay false
    // when inclusion amount is 0 so the server never books a companion row.
    const included = resolveMyCashbackInclusionAmount(80, 0, true);
    expect(included).toBe(0);
    expect(resolveWithdrawReceiveTotalTHB(60, included)).toBe(60);
    expect(included > 0).toBe(false);
  });
});
