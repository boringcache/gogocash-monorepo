import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const myCashbackPayload = vi.hoisted(() => ({
  current: null as Record<string, unknown> | null,
}));

vi.mock("expo-localization", () => ({
  getLocales: () => [{ languageTag: "en-US", languageCode: "en" }],
}));

vi.mock("@mobile/config/env", () => ({
  getMobileEnv: () => ({
    accountDataSource: "backend",
    apiUrl: "https://api.test",
  }),
}));

vi.mock("@mobile/auth/useMobileSessionSnapshot", () => ({
  useMobileSessionSnapshot: () => ({
    _id: "wallet-user",
    access_token: "wallet-token",
    username: "Wallet user",
  }),
}));

vi.mock("@mobile/account/customerAccountResource", () => ({
  useCustomerAccountResource: ({ resourceId }: { resourceId: string }) => {
    const shared = {
      endpoint: `/test/${resourceId}`,
      error: null,
      retry: vi.fn(),
      source: "backend",
    };

    if (resourceId === "wallet") {
      return {
        ...shared,
        data: {
          netAmount: 0,
          netAmountTHB: 0,
          totalPayoutTHB: 0,
          totalPayoutUSD: 0,
        },
        status: "ready",
      };
    }

    if (resourceId === "walletTransactions") {
      return {
        ...shared,
        data: { totalsByStatusAndCurrency: [] },
        status: "ready",
      };
    }

    if (resourceId === "walletMyCashback") {
      return {
        ...shared,
        data: myCashbackPayload.current,
        status: myCashbackPayload.current ? "ready" : "loading",
      };
    }

    return { ...shared, data: null, status: "empty" };
  },
}));

import { ToastProvider } from "@mobile/components/Toast";
import { CustomerWalletScreen } from "@mobile/screens/CustomerWalletScreen";

function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(ToastProvider, null, createElement(CustomerWalletScreen)),
    ),
  );
}

function paintedSurfaceFor(label: string): HTMLElement {
  const dashboard = screen.getByTestId("wallet-dashboard");
  let node: HTMLElement | null = within(dashboard).getByText(label).parentElement;
  while (node && !/r-backgroundColor-/.test(node.className ?? "")) {
    node = node.parentElement;
  }
  if (!node) throw new Error(`no painted wallet frame found for "${label}"`);
  return node;
}

describe("#2624 MyCashback wallet frame", () => {
  beforeEach(() => {
    myCashbackPayload.current = null;
  });

  it("hides the frame while the registration state is unknown", async () => {
    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("wallet-dashboard")).toBeTruthy();
    });
    expect(screen.queryByTestId("wallet-metric-mycashback")).toBeNull();
    expect(
      screen.queryByTestId("wallet-unlinked-cashback-notice"),
    ).toBeNull();
  });

  it("hides the frame for a customer the backend confirms is not registered", async () => {
    myCashbackPayload.current = {
      myCashbackUserUnlinked: true,
      totalMyCashbackTHB: 0,
      totalMyCashbackUSD: 0,
      availableUSD: 0,
      availableTHB: 0,
    };
    renderScreen();

    await waitFor(() => {
      expect(
        screen.getByTestId("wallet-unlinked-cashback-notice"),
      ).toBeTruthy();
    });
    expect(screen.queryByTestId("wallet-metric-mycashback")).toBeNull();
  });

  it("keeps the frame for a registered customer with a zero balance", async () => {
    myCashbackPayload.current = {
      totalMyCashbackTHB: 0,
      totalMyCashbackUSD: 0,
      availableUSD: 0,
      availableTHB: 0,
    };
    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("wallet-metric-mycashback")).toBeTruthy();
    });
  });

  it("styles a registered customer's frame like the plain Pending frame", async () => {
    myCashbackPayload.current = {
      totalMyCashbackTHB: 0,
      totalMyCashbackUSD: 0,
      availableUSD: 0,
      availableTHB: 0,
    };
    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("wallet-metric-mycashback")).toBeTruthy();
    });

    const myCashbackFrame = paintedSurfaceFor("MyCashback");
    const pendingFrame = paintedSurfaceFor("Pending");
    expect(getComputedStyle(myCashbackFrame).backgroundColor).toBe(
      getComputedStyle(pendingFrame).backgroundColor,
    );
    expect(getComputedStyle(myCashbackFrame).borderColor).toBe(
      getComputedStyle(pendingFrame).borderColor,
    );
    expect(
      getComputedStyle(within(myCashbackFrame).getByText("MyCashback")).color,
    ).toBe(getComputedStyle(within(pendingFrame).getByText("Pending")).color);
    expect(getComputedStyle(myCashbackFrame.children[1]).color).toBe(
      getComputedStyle(pendingFrame.children[1]).color,
    );
  });
});
