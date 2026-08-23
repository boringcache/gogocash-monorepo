// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  COMPILED_COUNTRIES,
  HOME_MARKET,
  resolveAppChromeMatrix,
  resolveMarketAvailability,
  WITHDRAW_MARKETS,
} from "@gogocash/contracts";

import { MARKET_LABEL } from "@/lib/marketFilter";

const getMarketAvailability = vi.fn();
const getAppChrome = vi.fn();
const listCountries = vi.fn();

vi.mock("@/lib/api", () => ({
  default: {
    getMarketAvailability: (...args: unknown[]) =>
      getMarketAvailability(...args),
    getAppChrome: (...args: unknown[]) => getAppChrome(...args),
    listCountries: (...args: unknown[]) => listCountries(...args),
    createCountry: vi.fn(),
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
  listCountries.mockReset();
  listCountries.mockResolvedValue({ countries: [...COMPILED_COUNTRIES] });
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
  it("lists registry countries in API order with TH home-locked", async () => {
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

  it("lists a created country from the registry, not only the compiled four", async () => {
    listCountries.mockResolvedValue({
      countries: [
        ...COMPILED_COUNTRIES,
        {
          iso2: "ID",
          name: "Indonesia",
          timezone: "Asia/Jakarta",
          locale_ids: ["en"],
          payout_rails: ["crypto"],
          fee_lane: "USD",
        },
      ],
    });

    render(<MarketsIndex />);

    const indonesia = await screen.findByRole("link", { name: /Indonesia/ });
    expect(indonesia).toHaveAttribute("href", "/markets/ID");
  });
});
