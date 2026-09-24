import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The MCB Detail modal rendered full-bleed with zero padding: two CSS bugs
 * compounded. (1) The `dialog.admin-native-dialog` reset in globals.css
 * declared `max-width: none; padding: 0` at (0,1,1) specificity, outranking
 * every Tailwind max-width and padding utility, so `w-full` stretched the
 * dialog across the viewport. (2) Fixed mx and my gutters sat beside `m-auto`
 * and pinned the card instead of centring it.
 */
describe("native dialog centering invariants", () => {
  it("given the dialog reset > then it is zero-specificity so utilities win", () => {
    const css = readFileSync(
      resolve(__dirname, "../../../app/globals.css"),
      "utf8",
    );
    // A bare `dialog.admin-native-dialog {` rule (element + class) beats
    // utilities; the reset must go through :where(). The ::backdrop rule is
    // not matchable by utilities and is exempt.
    const bareReset = /(?<!:where\()dialog\.admin-native-dialog\s*\{/g;
    expect([...css.matchAll(bareReset)]).toEqual([]);
    expect(css).toContain(":where(dialog.admin-native-dialog)");
  });

  it("given the native dialog classes > then m-auto centres alone, no fixed gutters", () => {
    const source = readFileSync(resolve(__dirname, "./index.tsx"), "utf8");
    expect(source).toContain("m-auto w-full");
    for (const gutter of ["mx-4", "my-4", "sm:mx-6", "sm:my-6"]) {
      expect(source).not.toContain(gutter);
    }
  });
});
