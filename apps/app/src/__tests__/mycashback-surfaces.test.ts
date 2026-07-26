import { afterEach, describe, expect, it, vi } from "vitest";

import {
  LIVE_WALLET_SUMMARY_ACCESSIBILITY_LABEL,
  isMyCashbackLinkFlowAvailable,
  resolveDefaultPostLoginPath,
  resolveLinkedMyCashbackAccounts,
  resolveMyCashbackClaimClientEnabled,
  resolveWalletSummaryAccessibilityLabel,
  shouldRenderMyCashbackFixtureSummary,
} from "@mobile/account/myCashbackSurfaces";
import { webWalletAccessibleSummary } from "@mobile/design/webDesignParity";

afterEach(() => {
  vi.unstubAllEnvs();
});

// #810 — the app must not assert a MyCashback link, or MyCashback money, that no
// backend response supports. Since #831 the API settles MyCashback only against an
// explicit `User.mycashback_linked_ids` link and reports zero for anyone unlinked,
// so a live build showing "Linked ***5678" or a 3,180.24 THB payout balance is
// contradicting the money path, not merely showing stale demo data.

const FIXTURE_ACCOUNTS = [{ id: "mc-5678", masked: "***5678" }] as const;

describe("resolveLinkedMyCashbackAccounts (#810)", () => {
  it("given a live backend build > then asserts NO linked account", () => {
    expect(resolveLinkedMyCashbackAccounts("backend", FIXTURE_ACCOUNTS)).toEqual([]);
  });

  it("given the design-fixtures build > then keeps the parity row", () => {
    expect(resolveLinkedMyCashbackAccounts("fixtures", FIXTURE_ACCOUNTS)).toEqual(
      FIXTURE_ACCOUNTS,
    );
  });

  // Fails closed: only the explicit "fixtures" mode may show a fabricated link.
  it("given any non-fixtures mode > then asserts NO linked account", () => {
    expect(resolveLinkedMyCashbackAccounts("disabled", FIXTURE_ACCOUNTS)).toEqual([]);
  });
});

describe("shouldRenderMyCashbackFixtureSummary (#810)", () => {
  it("given a live backend build > then hides the 3,504.60 / 633.60 / 3,180.24 card", () => {
    expect(shouldRenderMyCashbackFixtureSummary("backend")).toBe(false);
  });

  it("given the design-fixtures build > then keeps design parity", () => {
    expect(shouldRenderMyCashbackFixtureSummary("fixtures")).toBe(true);
  });

  it("given any non-fixtures mode > then hides the card", () => {
    expect(shouldRenderMyCashbackFixtureSummary("disabled")).toBe(false);
  });
});

describe("isMyCashbackLinkFlowAvailable (#810 / #957)", () => {
  // Claim stays dark unless EXPO_PUBLIC_MYCASHBACK_CLAIM_ENABLED=true — a live
  // build must not run the mock OTP path or present a fillable dead-end form.
  it("given a live backend build with claim dark > then the wizard is unavailable", () => {
    expect(isMyCashbackLinkFlowAvailable("backend", false)).toBe(false);
  });

  it("given a live backend build with claim enabled > then the real claim wizard is available", () => {
    expect(isMyCashbackLinkFlowAvailable("backend", true)).toBe(true);
  });

  it("given the design-fixtures build > then the demo flow still runs", () => {
    expect(isMyCashbackLinkFlowAvailable("fixtures", false)).toBe(true);
  });

  it("given any non-fixtures mode with claim dark > then the wizard is unavailable", () => {
    expect(isMyCashbackLinkFlowAvailable("disabled", true)).toBe(false);
  });
});

describe("resolveMyCashbackClaimClientEnabled (#957)", () => {
  it("given true > then enabled", () => {
    expect(resolveMyCashbackClaimClientEnabled("true")).toBe(true);
    expect(resolveMyCashbackClaimClientEnabled("TRUE")).toBe(true);
  });

  it("given unset or other values > then fail-closed", () => {
    expect(resolveMyCashbackClaimClientEnabled(undefined)).toBe(false);
    expect(resolveMyCashbackClaimClientEnabled("1")).toBe(false);
    expect(resolveMyCashbackClaimClientEnabled("false")).toBe(false);
  });
});

describe("resolveDefaultPostLoginPath (#957)", () => {
  it("given claim dark on backend > then skips the dead-end link intro", () => {
    expect(resolveDefaultPostLoginPath("backend", false)).toBe("/method/create");
  });

  it("given claim enabled on backend > then keeps the link intro funnel", () => {
    expect(resolveDefaultPostLoginPath("backend", true)).toBe("/link-mycashback");
  });

  it("given fixtures > then keeps the link intro funnel", () => {
    expect(resolveDefaultPostLoginPath("fixtures", false)).toBe("/link-mycashback");
  });
});

describe("resolveWalletSummaryAccessibilityLabel (#810)", () => {
  it("given a live backend build > then the label carries no fixture amount", () => {
    const label = resolveWalletSummaryAccessibilityLabel(
      "backend",
      webWalletAccessibleSummary,
    );
    expect(label).toBe(LIVE_WALLET_SUMMARY_ACCESSIBILITY_LABEL);
    expect(label).not.toContain("3,180.24");
  });

  it("given the design-fixtures build > then keeps the web-parity label", () => {
    expect(
      resolveWalletSummaryAccessibilityLabel("fixtures", webWalletAccessibleSummary),
    ).toBe(webWalletAccessibleSummary);
  });

  // Guards the reason this resolver exists: the parity string states a balance.
  it("the design-parity label really does read a fixture balance aloud", () => {
    expect(webWalletAccessibleSummary).toContain("3,180.24");
  });
});
