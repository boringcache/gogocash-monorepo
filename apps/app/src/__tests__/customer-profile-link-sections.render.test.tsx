import { createElement, type ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@mobile/components/Toast";
import { ProfileInfoPanel } from "@mobile/components/ProfileInfoPanel";
import type { MobileSession } from "@mobile/auth/session";

const accountDataSource = vi.hoisted(() => ({ current: "backend" as string }));

vi.mock("@mobile/config/env", () => ({
  getMobileEnv: () => ({ accountDataSource: accountDataSource.current }),
}));

// ProfileInfoPanel (+ ProfileHeroCard) calls useToast(), so wrap in ToastProvider — the same
// provider AppProviders supplies in the real app (mirrors customer-profile-detail-validators).
function renderPanel(session: MobileSession = { username: "Mock User" }): ReturnType<typeof render> {
  const panel: ReactElement = createElement(ProfileInfoPanel, { session });
  return render(createElement(ToastProvider, {}, panel));
}

// Web parity: the Profile subpage shows two sections below personal info — the MyCashBack
// account linking block and the social-media linking block (ProfileDesktopPersonalPanel).
describe("ProfileInfoPanel — MyCashBack + social link sections (web parity)", () => {
  beforeEach(() => {
    accountDataSource.current = "backend";
  });

  // Issue #411: live sessions must show real contact fields, not mock.user@gogocash.test.
  it("profile > given backend session email/mobile > then Link Email / Phone show those values", () => {
    renderPanel({
      email: "jan.phatsar@gmail.com",
      mobile: "+66812345678",
      username: "Jan",
    });
    expect(screen.getByDisplayValue("jan.phatsar@gmail.com")).toBeTruthy();
    expect(screen.getByDisplayValue("+66812345678")).toBeTruthy();
    expect(screen.queryByDisplayValue("mock.user@gogocash.test")).toBeNull();
    expect(screen.queryByDisplayValue("+66123456789")).toBeNull();
  });

  // Issue #411, the path the reporter actually hits. useMobileSessionSnapshot
  // starts at null and resolves the session in an effect, and
  // CustomerProfileDetailScreen renders <ProfileInfoPanel session={session ?? {}} />
  // ungated — so the panel's FIRST render always sees an empty session and the
  // real one arrives on a later render, with no remount. Seeding these fields
  // from a one-shot useState initializer therefore freezes them at their
  // empty-session value forever. Passing a populated session straight in (the
  // test above) cannot catch that; this rerender can.
  it("profile > given the session hydrates after mount > then Link Email / Phone adopt the real values", () => {
    const { rerender } = renderPanel({});

    rerender(
      createElement(
        ToastProvider,
        {},
        createElement(ProfileInfoPanel, {
          session: {
            email: "jan.phatsar@gmail.com",
            mobile: "+66812345678",
            username: "Jan",
          },
        }),
      ),
    );

    expect(screen.getByDisplayValue("jan.phatsar@gmail.com")).toBeTruthy();
    expect(screen.getByDisplayValue("+66812345678")).toBeTruthy();
  });

  // Same mount race, same issue family: the Name field hardcoded "Mock User" as
  // its fallback, so a live account with no username rendered fake data next to
  // a real balance.
  it("profile > given the session hydrates after mount > then Name adopts the real username", () => {
    const { rerender } = renderPanel({});

    expect(screen.queryByDisplayValue("Mock User")).toBeNull();

    rerender(
      createElement(
        ToastProvider,
        {},
        createElement(ProfileInfoPanel, { session: { username: "Jan" } }),
      ),
    );

    expect(screen.getByDisplayValue("Jan")).toBeTruthy();
  });

  it("profile > given the MyCashBack block > then shows the question, link CTA and description", () => {
    renderPanel();
    expect(screen.getByText("Have you ever had an account(s) with MyCashBack?")).toBeTruthy();
    expect(screen.getByText("Link your account here !!")).toBeTruthy();
    expect(
      screen.getByText(
        "For users with multiple MyCashBack accounts, you may link all of them to your GoGoCash profile here to manage your balances and activities from one centralized location.",
      ),
    ).toBeTruthy();
  });

  // #810 — REGRESSION. The masked "MyCashBack ***5678 — Linked" row was hardcoded
  // and rendered for EVERY user, live or not. No endpoint reports a user's linked
  // MyCashback accounts, and since #831 the API settles money only against an
  // explicit `User.mycashback_linked_ids` link — so on a live build this row told
  // the customer the opposite of what the money path believed. A live build must
  // assert no link at all rather than a plausible-looking one.
  it("profile > given a live backend build > then NO linked MyCashBack account is asserted", () => {
    accountDataSource.current = "backend";
    renderPanel();
    expect(screen.queryByText("***5678")).toBeNull();
    expect(screen.queryByText("Linked")).toBeNull();
    expect(screen.queryByText("Unlink")).toBeNull();
    // The honest half of the section stays: the question and the link CTA.
    expect(screen.getByText("Link your account here !!")).toBeTruthy();
  });

  it("profile > given the design-fixtures build > then the parity linked row still renders", () => {
    accountDataSource.current = "fixtures";
    renderPanel();
    expect(screen.getByText("***5678")).toBeTruthy();
    expect(screen.getByText("Linked")).toBeTruthy();
    expect(screen.getByText("Unlink")).toBeTruthy();
  });

  it("profile > given the social block > then shows the launch providers and hides Apple/X", () => {
    renderPanel();
    expect(screen.getByText("Link to your Social Media for Easy in One-click!")).toBeTruthy();
    for (const label of [
      "Link with Gmail",
      "Link with Facebook",
      "Link with Line",
      "Link with Telegram",
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    // Dormant for launch (same policy as CustomerAuthScreen social buttons).
    expect(screen.queryByText("Link with X")).toBeNull();
    expect(screen.queryByText("Link with Apple")).toBeNull();
  });
});
