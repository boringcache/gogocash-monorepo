import { describe, expect, it } from "vitest";

import {
  HOME_BANNER_SLOT_TOTAL,
  marketCmsHrefs,
  marketCockpitHref,
  occupiedHomeBannerSlotCount,
  parseMarketCockpitIso2,
} from "./marketsCockpit";

describe("parseMarketCockpitIso2", () => {
  it("accepts launched markets and does not fold unknown ISO to TH", () => {
    expect(parseMarketCockpitIso2("VN")).toBe("VN");
    expect(parseMarketCockpitIso2("vn")).toBe("VN");
    expect(parseMarketCockpitIso2(["PH"])).toBe("PH");
    expect(parseMarketCockpitIso2("SG")).toBe("SG");
    expect(parseMarketCockpitIso2("MM")).toBe("MM");
    expect(parseMarketCockpitIso2("TW")).toBe("TW");
    expect(parseMarketCockpitIso2("thailand")).toBeUndefined();
    expect(parseMarketCockpitIso2("")).toBeUndefined();
    expect(parseMarketCockpitIso2(undefined)).toBeUndefined();
  });
});

describe("market cockpit hrefs", () => {
  it("builds the country path from the ISO, not a TH fallback", () => {
    expect(marketCockpitHref("VN")).toBe("/markets/VN");
    expect(marketCockpitHref("TH")).toBe("/markets/TH");
  });

  it("deep-links CMS editors with the market query", () => {
    expect(marketCmsHrefs("VN")).toEqual({
      banners: "/banner?market=VN",
      popups: "/banner/modal-popups?market=VN",
      topBrands: "/brands?tab=top-brands&market=VN",
      landingRails: "/brands?tab=landing-rails&market=VN",
      allBrands: "/banner/all-brand-page?target=all-brands&market=VN",
      allShops: "/banner/all-brand-page?target=all-shops&market=VN",
      productDiscovery:
        "/banner/all-brand-page?target=product-discovery&market=VN",
      brands: "/brands?market=VN",
      shops: "/catalog/shops?market=VN",
      products: "/catalog/products?market=VN",
      fee: "/fee",
      legal: "/legal",
    });
  });
});

describe("occupiedHomeBannerSlotCount", () => {
  it("counts artwork slots and treats a missing doc as empty, not TH", () => {
    expect(occupiedHomeBannerSlotCount(undefined)).toBe(0);
    expect(occupiedHomeBannerSlotCount(null)).toBe(0);
    expect(
      occupiedHomeBannerSlotCount({
        image_1: "https://cdn.example/a.png",
        image_3: "https://cdn.example/c.png",
      } as never),
    ).toBe(2);
    expect(HOME_BANNER_SLOT_TOTAL).toBe(5);
  });
});
