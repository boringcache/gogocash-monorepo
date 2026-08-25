// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ delete: vi.fn(), get: vi.fn() }));
const permissions = vi.hoisted(() => ({ apiRole: "admin", can: vi.fn() }));

vi.mock("@/lib/axios/client", () => ({ default: api }));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    apiRole: permissions.apiRole,
    can: permissions.can,
    ready: true,
  }),
}));
vi.mock("./FormCoupon", () => ({ default: () => null }));
vi.mock("./CouponBrandCell", () => ({
  CouponBrandCell: () => <span>Example Shop</span>,
}));

import CouponTable from "./CouponTable";
import type { CouponData, ResponseCoupon } from "@/types/coupon";

/**
 * The coupon list used to build its own Previous / page-numbers / Next strip,
 * duplicating `common/TablePagination`. The copy had already drifted: both
 * carried page buttons at `px-2.5 py-1.5`, a 34px padding-derived height, and
 * when TablePagination was moved onto the S size ladder the shared fix did not
 * reach here — the same change had to be made twice.
 *
 * These cases pin the shared component's markers, so a third copy cannot
 * quietly appear. The strongest single marker is the `aria-label="Pagination"`
 * landmark, which only TablePagination emits.
 */
const coupon: CouponData = {
  __v: 0,
  _id: "507f1f77bcf86cd799439011",
  code: "SAVE10",
  createdAt: new Date("2026-07-01T00:00:00.000Z"),
  description: "Ten percent off",
  disabled: false,
  discount: 10,
  discount_type: "percent",
  eligibility: "all_users",
  end_date: "2026-08-31",
  link: "https://example.com/save",
  max_cap: "100",
  min_spend: "500",
  name: "Save ten",
  offer_id: {
    _id: "507f1f77bcf86cd799439012",
    offer_name: "Example Shop",
  },
  quantity: 100,
  quantity_used: 3,
  start_date: "2026-07-01",
  updatedAt: new Date("2026-07-01T00:00:00.000Z"),
};

/** Three pages of ten, so the strip renders at all. */
function multiPage(page: number): ResponseCoupon {
  return {
    data: [coupon],
    limit: "10",
    page: String(page),
    total: 25,
    totalPages: 3,
  };
}

function renderTable() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <CouponTable />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: multiPage(1) });
  permissions.can.mockReset().mockReturnValue(true);
});

afterEach(cleanup);

describe("CouponTable uses the shared pagination", () => {
  it("given more than one page > then it renders the shared Pagination landmark", async () => {
    renderTable();

    await waitFor(() =>
      expect(
        screen.getByRole("navigation", { name: "Pagination" }),
      ).toBeTruthy(),
    );
  });

  /**
   * `aria-label="Page N"` is TablePagination's own labelling. The hand-rolled
   * copy had no accessible name on its page buttons at all, so this assertion
   * fails against a reintroduced copy even if it looks identical.
   */
  it("given three pages > then each page button carries the shared aria-label", async () => {
    renderTable();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Page 2" })).toBeTruthy(),
    );
    expect(screen.getByRole("button", { name: "Page 3" })).toBeTruthy();
  });

  it("given the current page > then it is marked aria-current", async () => {
    renderTable();

    const current = await screen.findByRole("button", { name: "Page 1" });
    expect(current.getAttribute("aria-current")).toBe("page");
  });

  /**
   * The summary text the hand-rolled block produced, preserved exactly so the
   * swap is invisible to an operator: "Showing 1 to 10 of 25 results".
   */
  it("given page 1 of 25 results > then the summary reads as it did before", async () => {
    renderTable();

    expect(
      await screen.findByText(/Showing 1 to 10 of 25 results/),
    ).toBeInTheDocument();
  });

  it("given the first page > then Previous is disabled and Next is not", async () => {
    renderTable();

    const prev = await screen.findByRole("button", { name: "Previous" });
    expect(prev).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();
  });

  it("given a single page > then no pagination is rendered at all", async () => {
    api.get.mockResolvedValue({
      data: { data: [coupon], limit: "10", page: "1", total: 1, totalPages: 1 },
    });
    renderTable();

    await screen.findByText("Example Shop");
    expect(
      screen.queryByRole("navigation", { name: "Pagination" }),
    ).not.toBeInTheDocument();
  });
});
