// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * MyCashback-only accounts have NO row in the GoGoCash `users` collection, so
 * `withdrawDetail.user` comes back without identifiers or timestamps and the
 * General information summary rendered "—" for everything — indistinguishable
 * from a failed Atlas read.
 *
 * Buyer ID, Publisher ID and both timestamps DO exist on the MyCashback document,
 * so the summary must fall back to it. Credit score / tier / membership /
 * subscription are GoGoCash-only (credit score is computed from the users
 * collection + conversions), so they must read as not-applicable, not missing.
 *
 * MyCashbackProfileSection is stubbed to null below, so any MyCashback value that
 * appears is proof the SUMMARY resolved it — not the lower profile block.
 */
const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams("from=mycashback"),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "mcb-1" }),
  useSearchParams: () => mocks.searchParams,
}));

// A MyCashback-only user: phone-only, no identifiers, no standing metrics.
const GOGOCASH_USER = {
  _id: "mcb-1",
  mobile: "0638701924",
  mobiles: ["0638701924"],
};

const MYCASHBACK_DOC = {
  buyerId: "tmn.10088661888",
  createdAt: "2025-12-30T23:54:47.000Z",
  publisherId: "5fe00f25be6e4a4964398e02",
  updatedAt: "2025-12-30T23:55:34.000Z",
};

vi.mock("@/lib/axios/client", () => ({
  fetcher: vi.fn(async (url: string) =>
    String(url).includes("get-mycashback-user") ? [MYCASHBACK_DOC] : [],
  ),
  fetcherPost: vi.fn(async (args: string | [string, unknown]) => {
    const url = Array.isArray(args) ? args[0] : args;
    if (String(url).includes("list-check-admin")) {
      return { user: GOGOCASH_USER, allConversions: [] };
    }
    return {};
  }),
}));

vi.mock("@/lib/api/adminModulesApi", () => ({
  getMembershipUsers: vi.fn(async () => ({ data: [] })),
  resolveCashbackRequest: vi.fn(async () => ({})),
}));

vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/lib/api/withdrawUserContactApi", () => ({
  deleteWithdrawUserData: vi.fn(async () => undefined),
  sendWithdrawUserContactOtp: vi.fn(async () => ({})),
  updateWithdrawUserProfile: vi.fn(async () => undefined),
  verifyWithdrawUserContactOtp: vi.fn(async () => undefined),
}));

// Neutralise sibling surfaces — especially the MyCashback profile block, so the
// assertions below can only be satisfied by the summary's own fallback.
vi.mock("./UserActiveBenefits", () => ({ default: () => null }));
vi.mock("./MyCashbackProfileSection", () => ({ default: () => null }));
vi.mock("./ModalWithdraw", () => ({ default: () => null }));
vi.mock("./WithdrawDetailLazyGrids", () => ({ default: () => null }));
vi.mock("./WithdrawUserContactEditor", () => ({ default: () => null }));
vi.mock("@/components/wallet/UserWalletPanel", () => ({ default: () => null }));
vi.mock("@/components/wallet/CashbackApprovalNotice", () => ({
  default: () => null,
}));

import WithdrawDetail from "./WithdrawDetail";

function renderDetail() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <WithdrawDetail />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("WithdrawDetail — MyCashback account summary", () => {
  it("falls back to the MyCashback document for Buyer ID and Publisher ID", async () => {
    renderDetail();

    await waitFor(() => {
      expect(screen.getByText(MYCASHBACK_DOC.buyerId)).toBeInTheDocument();
    });
    expect(
      screen.getByText(MYCASHBACK_DOC.publisherId),
    ).toBeInTheDocument();
  });

  it("labels GoGoCash-only standing metrics as not applicable instead of missing", async () => {
    renderDetail();

    await waitFor(() => {
      expect(screen.getByText("Buyer ID:")).toBeInTheDocument();
    });

    // Credit Score / Credit Tier / Membership / Subscription all resolve to the
    // explicit not-applicable copy for a MyCashback-only account.
    const notApplicable = screen.getAllByText(
      /Not applicable \(MyCashback account\)/,
    );
    expect(notApplicable.length).toBeGreaterThan(0);
  });
});
