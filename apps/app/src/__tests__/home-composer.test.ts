import { afterEach, describe, expect, it } from "vitest";

import { COMPILED_DEFAULT_HOME_LAYOUT } from "@gogocash/contracts";
import {
  fetchHomeLayout,
  parsePublicHomeLayout,
  resetHomeLayoutCacheForTests,
} from "@mobile/screens/home/homeComposer";

const API = "https://api-staging.gogocash.co";

const okResponse = (payload: unknown) =>
  ({
    json: async () => payload,
    ok: true,
    status: 200,
  }) as unknown as Response;

afterEach(() => {
  resetHomeLayoutCacheForTests();
});

describe("parsePublicHomeLayout", () => {
  it("uses the compiled Thailand order when modules is missing", () => {
    expect(parsePublicHomeLayout({ market: "VN" })).toEqual([
      ...COMPILED_DEFAULT_HOME_LAYOUT,
    ]);
  });

  it("keeps admin order and drops an invented module id", () => {
    expect(
      parsePublicHomeLayout({
        market: "VN",
        modules: [
          { id: "categories", state: "live" },
          { id: "made_up_rail", state: "live" },
          { id: "hero_banners", state: "hidden" },
        ],
      }),
    ).toEqual([
      { id: "categories", state: "live" },
      { id: "hero_banners", state: "hidden" },
      { id: "top_brands", state: "live" },
      { id: "landing_rails", state: "live" },
      { id: "quest_promo", state: "live" },
    ]);
  });

  it.each([null, undefined, 42, "layout", true])(
    "rejects a non-object payload (%s)",
    (payload) => {
      expect(parsePublicHomeLayout(payload)).toBeUndefined();
    },
  );
});

describe("fetchHomeLayout", () => {
  it("asks for the named market", async () => {
    let url = "";
    const fetchImpl = async (input: RequestInfo | URL) => {
      url = String(input);
      return okResponse({
        market: "VN",
        modules: [...COMPILED_DEFAULT_HOME_LAYOUT],
      });
    };

    await fetchHomeLayout(API, fetchImpl as typeof fetch, "VN");
    expect(url).toBe(`${API}/home-layout?market=VN`);
  });

  it("fail-closes to the compiled default when the GET errors", async () => {
    const fetchImpl = async () => {
      throw new Error("offline");
    };
    await expect(
      fetchHomeLayout(API, fetchImpl as typeof fetch, "TH"),
    ).resolves.toBeUndefined();
  });
});
