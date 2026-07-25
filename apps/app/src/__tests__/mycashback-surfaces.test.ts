import { describe, expect, it } from "vitest";

import {
  LIVE_WALLET_SUMMARY_ACCESSIBILITY_LABEL,
  isMyCashbackLinkFlowAvailable,
  resolveLinkedMyCashbackAccounts,
  resolveWalletSummaryAccessibilityLabel,
  shouldRenderMyCashbackFixtureSummary,
} from "@mobile/account/myCashbackSurfaces";
import { webWalletAccessibleSummary } from "@mobile/design/webDesignParity";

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

describe("isMyCashbackLinkFlowAvailable (#810)", () => {
  // The wizard has no network calls: it compares the typed code against a
  // constant and renders "Verification successful". There is no bind endpoint,
  // so a live build must never reach that success screen.
  it("given a live backend build > then the mock verification is unavailable", () => {
    expect(isMyCashbackLinkFlowAvailable("backend")).toBe(false);
  });

  it("given the design-fixtures build > then the demo flow still runs", () => {
    expect(isMyCashbackLinkFlowAvailable("fixtures")).toBe(true);
  });

  it("given any non-fixtures mode > then the mock verification is unavailable", () => {
    expect(isMyCashbackLinkFlowAvailable("disabled")).toBe(false);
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
