import type { AccountDataSource } from "@mobile/auth/routeGuard";

/**
 * #810 — what the app is allowed to claim about MyCashback.
 *
 * BACKGROUND
 * MyCashback money used to settle against a per-request phone/email match. That
 * is fixed on the API: `apps/api/src/user/mycashback-link.ts` is now the single
 * authority, money settles only against an explicitly persisted link
 * (`User.mycashback_linked_ids`), and an unlinked user resolves to nothing.
 *
 * The app never caught up. Four surfaces still assert a MyCashback link, or
 * MyCashback money, that no backend response supports:
 *   - the profile "MyCashBack ***5678 — Linked" row, hardcoded and rendered for
 *     EVERY user (there is no link API to read, so nobody is provably linked);
 *   - `/withdraw/my-cashback`, printing 3,504.60 / 633.60 / 3,180.24 THB with no
 *     request behind them;
 *   - the wallet summary card's screen-reader label, which reads the fixture
 *     total 3,180.24 aloud regardless of the real balance;
 *   - the link wizard, which accepts a hardcoded OTP and shows "Verification
 *     successful" while sending nothing anywhere.
 *
 * THE RULE
 * A live build may only show what the backend actually returned. There is no
 * link/bind endpoint yet, so in a live build the honest answers are "no linked
 * account", "no MyCashback figures", and "linking is not available" — never a
 * plausible-looking number. This mirrors `resolveProfileCashbackBreakdownRows`,
 * which already hides the profile balance-breakdown fixtures in live mode.
 *
 * Fails CLOSED: fixtures render ONLY under the explicit `"fixtures"` data
 * source. Any other value — including a future or misspelled mode that
 * `parseAccountDataSource` lets through — is treated as live and shows nothing.
 * A missing row is a design regression; a fabricated balance next to a Withdraw
 * button is a money bug.
 */
function isDesignFixtureBuild(accountDataSource: AccountDataSource): boolean {
  return accountDataSource === "fixtures";
}

/**
 * Screen-reader label for the wallet cashback summary in a live build.
 *
 * The design-parity label embeds the fixture total ("Total Cashback Available:
 * 3,180.24. Last Updated: 28 Mar 2026 07:00."). Sighted users see the live
 * metrics rendered inside the card; a screen-reader user was told the fixture.
 * The live label names the card and leaves the numbers to the card's own
 * (live) contents.
 */
export const LIVE_WALLET_SUMMARY_ACCESSIBILITY_LABEL = "Wallet — Cashback Summary";

/**
 * The MyCashback accounts the profile may display as linked.
 *
 * Empty in a live build: no endpoint reports a user's linked accounts, so any
 * row shown there is an unverified claim. Returning `[]` hides the row and the
 * "Linked" / "Unlink" controls with it — the section keeps its question and its
 * "Link your account here !!" CTA, which are honest.
 */
export function resolveLinkedMyCashbackAccounts<T>(
  accountDataSource: AccountDataSource,
  fixtureAccounts: ReadonlyArray<T>,
): ReadonlyArray<T> {
  return isDesignFixtureBuild(accountDataSource) ? fixtureAccounts : [];
}

/**
 * Whether `/withdraw/my-cashback` may render its hardcoded earnings figures.
 *
 * False in a live build. The three amounts have no request behind them, and
 * they sit one tap from the withdraw form — the exact place a fabricated
 * balance does damage.
 */
export function shouldRenderMyCashbackFixtureSummary(
  accountDataSource: AccountDataSource,
): boolean {
  return isDesignFixtureBuild(accountDataSource);
}

/**
 * Whether the MyCashback link wizard may run its mock verification.
 *
 * False in a live build. The wizard has no network calls at all: it compares
 * the typed code against a constant and shows "Verification successful". A user
 * who completes it believes their MyCashback account is linked when nothing was
 * sent or persisted — and, since #831, an unlinked user's MyCashback balance is
 * correctly zero, so the app would be promising money it will never show.
 */
export function isMyCashbackLinkFlowAvailable(
  accountDataSource: AccountDataSource,
): boolean {
  return isDesignFixtureBuild(accountDataSource);
}

/** Wallet summary a11y label: the fixture string only in a fixtures build. */
export function resolveWalletSummaryAccessibilityLabel(
  accountDataSource: AccountDataSource,
  fixtureLabel: string,
): string {
  return isDesignFixtureBuild(accountDataSource)
    ? fixtureLabel
    : LIVE_WALLET_SUMMARY_ACCESSIBILITY_LABEL;
}
