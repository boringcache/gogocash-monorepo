import { createElement } from "react";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GranularConsent } from "@mobile/pdpa/cookieConsentStorage";

// Behavioral render coverage for RouteAnalyticsTracker (A2 consent latch + A3
// login_state via useAuthGuardSession). Controllable pathname / session / consent
// so we can assert page_view cadence and props without a real PostHog provider.

const capture = vi.fn();
const identify = vi.fn();
const reset = vi.fn();

let mockPathname = "/";
let mockReady = true;
let mockIsAuthed = false;
let mockConsent: GranularConsent = {
  essential: true,
  product_analytics: true,
  session_replay: false,
  marketing_analytics: false,
};

vi.mock("@mobile/analytics/useAnalytics", () => ({
  useAnalytics: () => ({ capture, identify, reset }),
}));

vi.mock("@mobile/auth/useAuthGuardSession", () => ({
  useAuthGuardSession: () => ({ ready: mockReady, isAuthed: mockIsAuthed }),
}));

vi.mock("@mobile/pdpa/consentStore", () => ({
  useConsentStore: () => ({
    consent: mockConsent,
    updateConsent: vi.fn(),
  }),
}));

vi.mock("expo-router", () => ({
  usePathname: () => mockPathname,
}));

async function loadTracker() {
  const mod = await import("@mobile/analytics/RouteAnalyticsTracker");
  return mod.RouteAnalyticsTracker;
}

describe("RouteAnalyticsTracker (render)", () => {
  beforeEach(() => {
    capture.mockClear();
    identify.mockClear();
    reset.mockClear();
    mockPathname = "/";
    mockReady = true;
    mockIsAuthed = false;
    mockConsent = {
      essential: true,
      product_analytics: true,
      session_replay: false,
      marketing_analytics: false,
    };
  });

  afterEach(() => {
    mockPathname = "/";
    mockReady = true;
    mockIsAuthed = false;
  });

  it("mounts without throwing and renders nothing (null component)", async () => {
    const RouteAnalyticsTracker = await loadTracker();
    const { container, unmount } = render(createElement(RouteAnalyticsTracker));
    expect(container.textContent).toBe("");
    unmount();
  });

  it("does not throw when re-rendered (effect re-runs on the same path are safe)", async () => {
    const RouteAnalyticsTracker = await loadTracker();
    const { rerender, unmount } = render(createElement(RouteAnalyticsTracker));
    expect(() => rerender(createElement(RouteAnalyticsTracker))).not.toThrow();
    unmount();
  });

  it("mounts silently — no console.error from the effect or the no-op analytics path", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const RouteAnalyticsTracker = await loadTracker();
    const { unmount } = render(createElement(RouteAnalyticsTracker));
    expect(spy).not.toHaveBeenCalled();
    unmount();
    spy.mockRestore();
  });

  it("fires page_view with login_state from useAuthGuardSession once ready", async () => {
    mockReady = false;
    mockIsAuthed = false;
    const RouteAnalyticsTracker = await loadTracker();
    const { rerender, unmount } = render(createElement(RouteAnalyticsTracker));

    // Not ready yet — must not latch a guest page_view against the landing path.
    expect(capture).not.toHaveBeenCalled();

    mockReady = true;
    mockIsAuthed = true;
    rerender(createElement(RouteAnalyticsTracker));

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith("page_view", expect.objectContaining({
      page_path: "/",
      page_type: "home",
      login_state: "authenticated",
    }));
    unmount();
  });

  it("dedupes page_view for the same pathname until the path changes", async () => {
    const RouteAnalyticsTracker = await loadTracker();
    const { rerender, unmount } = render(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(1);

    rerender(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(1);

    mockPathname = "/wallet";
    rerender(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(2);
    expect(capture).toHaveBeenLastCalledWith("page_view", expect.objectContaining({
      page_path: "/wallet",
      login_state: "guest",
    }));
    unmount();
  });

  it("clears the path latch on product_analytics false→true and re-fires landing page_view", async () => {
    mockConsent = {
      essential: true,
      product_analytics: false,
      session_replay: false,
      marketing_analytics: false,
    };
    const RouteAnalyticsTracker = await loadTracker();
    const { rerender, unmount } = render(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(1);

    // Same pathname, still no consent — latch holds; no second fire.
    rerender(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(1);

    // Granting consent while the user sits still must re-fire (A2 / D3).
    mockConsent = {
      essential: true,
      product_analytics: true,
      session_replay: false,
      marketing_analytics: false,
    };
    rerender(createElement(RouteAnalyticsTracker));
    expect(capture).toHaveBeenCalledTimes(2);
    expect(capture).toHaveBeenLastCalledWith("page_view", expect.objectContaining({
      page_path: "/",
      page_type: "home",
    }));
    unmount();
  });
});
