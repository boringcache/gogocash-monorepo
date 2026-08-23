// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  HOME_MARKET,
  resolveAppChromeMatrix,
  resolveMarketAvailability,
  WITHDRAW_MARKETS,
} from "@gogocash/contracts";

import { MARKET_LABEL } from "@/lib/marketFilter";

const getMarketAvailability = vi.fn();
const getAppChrome = vi.fn();

vi.mock("@/lib/api", () => ({
  default: {
    getMarketAvailability: (...args: unknown[]) =>
      getMarketAvailability(...args),
    getAppChrome: (...args: unknown[]) => getAppChrome(...args),
  },
}));

vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

import MarketsIndex from "./MarketsIndex";

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  getMarketAvailability.mockReset();
  getAppChrome.mockReset();
  getMarketAvailability.mockResolvedValue({
    availability: resolveMarketAvailability([]),
    recorded: [],
    readiness: WITHDRAW_MARKETS.map((market) => ({
      market,
      feeRule: market === HOME_MARKET ? "not-required" : "missing",
      legalVariants: 0,
    })),
  });
  getAppChrome.mockResolvedValue({
    chrome: resolveAppChromeMatrix([]),
    recorded: [],
  });
});

describe("MarketsIndex", () => {
  it("lists compile-time markets in declaration order with TH home-locked", async () => {
    render(<MarketsIndex />);

    const thailand = await screen.findByRole("link", { name: /Thailand/ });
    expect(thailand).toHaveAttribute("href", "/markets/TH");
    expect(screen.getByText("Open · locked")).toBeTruthy();

    const hrefs = WITHDRAW_MARKETS.map((market) =>
      screen.getByRole("link", { name: new RegExp(MARKET_LABEL[market]) }),
    ).map((node) => node.getAttribute("href"));
    expect(hrefs).toEqual(
      WITHDRAW_MARKETS.map((market) => `/markets/${market}`),
    );
  });
});
