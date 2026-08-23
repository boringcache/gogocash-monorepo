// @vitest-environment happy-dom
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { COMPILED_DEFAULT_HOME_LAYOUT } from "@gogocash/contracts";

const getHomeLayout = vi.fn();
const saveHomeLayout = vi.fn();

vi.mock("@/lib/api", () => ({
  default: {
    getHomeLayout: (...args: unknown[]) => getHomeLayout(...args),
    saveHomeLayout: (...args: unknown[]) => saveHomeLayout(...args),
  },
}));

vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

import HomeLayoutPanel from "./HomeLayoutPanel";

const compiledView = {
  market: "VN",
  modules: [...COMPILED_DEFAULT_HOME_LAYOUT],
  source: "compiled" as const,
};

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  getHomeLayout.mockReset();
  saveHomeLayout.mockReset();
  getHomeLayout.mockResolvedValue(compiledView);
  saveHomeLayout.mockResolvedValue({
    ...compiledView,
    source: "recorded",
    updated_by: "admin-1",
  });
});

describe("HomeLayoutPanel", () => {
  it("Vietnam starts on the compiled Thailand home order", async () => {
    render(<HomeLayoutPanel market="VN" />);

    expect(
      await screen.findByRole("radiogroup", { name: "Hero banners" }),
    ).toBeTruthy();
    expect(screen.getByText("1. Hero banners")).toBeTruthy();
    expect(screen.getByText("2. Top brands")).toBeTruthy();
    expect(screen.getByText("3. Categories")).toBeTruthy();
    expect(screen.getByText("4. Landing rails")).toBeTruthy();
    expect(screen.getByText("5. Quest promo")).toBeTruthy();
    expect(getHomeLayout).toHaveBeenCalledWith("VN");
  });

  it("scopes save to the selected market on one PUT", async () => {
    const user = userEvent.setup();
    render(<HomeLayoutPanel market="VN" />);
    await screen.findByRole("button", { name: "Save home layout" });

    await user.click(screen.getAllByRole("button", { name: "Down" })[0]!);
    await user.click(screen.getByRole("button", { name: "Save home layout" }));

    await waitFor(() => {
      expect(saveHomeLayout).toHaveBeenCalledWith({
        market: "VN",
        modules: [
          { id: "top_brands", state: "live" },
          { id: "hero_banners", state: "live" },
          { id: "categories", state: "live" },
          { id: "landing_rails", state: "live" },
          { id: "quest_promo", state: "live" },
        ],
      });
    });
  });

  it("can hide a catalog member without dropping it from the list", async () => {
    const user = userEvent.setup();
    render(<HomeLayoutPanel market="PH" />);
    const quest = await screen.findByRole("radiogroup", {
      name: "Quest promo",
    });

    await user.click(within(quest).getByRole("radio", { name: /^Off/ }));
    await user.click(screen.getByRole("button", { name: "Save home layout" }));

    await waitFor(() => {
      expect(saveHomeLayout).toHaveBeenCalledWith({
        market: "PH",
        modules: [
          { id: "hero_banners", state: "live" },
          { id: "top_brands", state: "live" },
          { id: "categories", state: "live" },
          { id: "landing_rails", state: "live" },
          { id: "quest_promo", state: "hidden" },
        ],
      });
    });
  });
});
