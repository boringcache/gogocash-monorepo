import { describe, expect, it } from "vitest";

import {
  cmsMarketsForCountrySet,
  defaultCmsMarket,
  resolveAdminCmsMarket,
  withAdminCmsMarket,
} from "@admin/api/adminCmsMarket";
import {
  canFetchForCountrySet,
  clampedListMarket,
  filterBrandCountries,
  formatAdminScopeLabel,
  parseAdminCountrySet,
  parseAdminGeoScope,
} from "@admin/auth/adminGeoScope";

describe("adminGeoScope", () => {
  it("defaults a missing payload to HQ", () => {
    expect(parseAdminGeoScope(undefined)).toEqual({ kind: "hq" });
    expect(parseAdminCountrySet(undefined)).toBe("all");
    expect(formatAdminScopeLabel(undefined)).toBeNull();
    expect(
      formatAdminScopeLabel({
        scope: { kind: "hq" },
        countrySet: "all",
      }),
    ).toBe("All markets");
  });

  it("labels a country set without importing the web geo helper", () => {
    expect(
      formatAdminScopeLabel({
        scope: { kind: "country", countryCodes: ["TH"] },
        countrySet: ["TH"],
      }),
    ).toBe("Viewing: Thailand");
  });

  it("clamps list market to the assignment and does not fold out-of-scope into TH", () => {
    expect(clampedListMarket(["TH"])).toEqual({ kind: "value", value: "TH" });
    expect(clampedListMarket(["TH"], "VN")).toEqual({ kind: "empty" });
    expect(clampedListMarket("all", "VN")).toEqual({
      kind: "value",
      value: "VN",
    });
    expect(canFetchForCountrySet(undefined)).toBe(true);
    expect(canFetchForCountrySet("all")).toBe(true);
    expect(canFetchForCountrySet(["TH"])).toBe(true);
    expect(canFetchForCountrySet([])).toBe(false);
    expect(clampedListMarket(["TH", "VN"])).toEqual({ kind: "omit" });
    expect(canFetchForCountrySet(["TH", "VN"])).toBe(true);
    expect(clampedListMarket(["TH", "VN"], "VN")).toEqual({
      kind: "value",
      value: "VN",
    });
    expect(clampedListMarket(["TH", "VN"], "SG")).toEqual({ kind: "empty" });
  });

  it("filters brand country chips to the assigned launch markets", () => {
    expect(
      filterBrandCountries(["Thailand", "Vietnam", "Indonesia"] as const, [
        "TH",
      ]),
    ).toEqual(["Thailand"]);
  });
});

describe("adminCmsMarket", () => {
  it("omits TH from the query and appends other compiled markets", () => {
    expect(withAdminCmsMarket("/admin/banner-home")).toBe("/admin/banner-home");
    expect(withAdminCmsMarket("/admin/banner-home", "TH")).toBe(
      "/admin/banner-home",
    );
    expect(withAdminCmsMarket("/admin/banner-home", "PH")).toBe(
      "/admin/banner-home?market=PH",
    );
    expect(withAdminCmsMarket("/admin/banner-home?foo=1", "VN")).toBe(
      "/admin/banner-home?foo=1&market=VN",
    );
    expect(withAdminCmsMarket("/admin/banner-home", "SG")).toBe(
      "/admin/banner-home?market=SG",
    );
    expect(withAdminCmsMarket("/admin/banner-home", "TW")).toBe(
      "/admin/banner-home",
    );
  });

  it("restricts chips to the assigned compiled markets", () => {
    expect(cmsMarketsForCountrySet("all")).toEqual([
      "TH",
      "VN",
      "PH",
      "LA",
      "ID",
      "SG",
      "MY",
      "MM",
    ]);
    expect(cmsMarketsForCountrySet(["VN"])).toEqual(["VN"]);
    expect(cmsMarketsForCountrySet([])).toEqual([]);
    expect(defaultCmsMarket(["VN"])).toBe("VN");
    expect(defaultCmsMarket("all")).toBe("TH");
  });

  it("does not fold an empty assignment into Thailand", () => {
    expect(resolveAdminCmsMarket([])).toBeNull();
    expect(resolveAdminCmsMarket([], "TH")).toBeNull();
    expect(resolveAdminCmsMarket(["TW"])).toBeNull();
    expect(resolveAdminCmsMarket(["SG"])).toBe("SG");
    expect(resolveAdminCmsMarket(["VN"], "TH")).toBe("VN");
    expect(resolveAdminCmsMarket("all", "VN")).toBe("VN");
    expect(resolveAdminCmsMarket(["TH", "VN"])).toBe("TH");
  });
});
