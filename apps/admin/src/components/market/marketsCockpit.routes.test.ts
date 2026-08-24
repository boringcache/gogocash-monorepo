import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const availabilityPage = readFileSync(
  new URL(
    "../../app/(admin)/(others-pages)/market-availability/page.tsx",
    import.meta.url,
  ),
  "utf8",
);
const appMenuPage = readFileSync(
  new URL(
    "../../app/(admin)/(others-pages)/app-menu/page.tsx",
    import.meta.url,
  ),
  "utf8",
);
const countryPage = readFileSync(
  new URL(
    "../../app/(admin)/(others-pages)/markets/[iso2]/page.tsx",
    import.meta.url,
  ),
  "utf8",
);
const chromePanel = readFileSync(
  new URL("./AppMenuPanel.tsx", import.meta.url),
  "utf8",
);
const homeLayoutPanel = readFileSync(
  new URL("./HomeLayoutPanel.tsx", import.meta.url),
  "utf8",
);
const countryWorkspace = readFileSync(
  new URL("./MarketCountryWorkspace.tsx", import.meta.url),
  "utf8",
);
const authMatrix = readFileSync(
  new URL(
    "../auth-provider-config/AuthProviderAvailabilityMatrix.tsx",
    import.meta.url,
  ),
  "utf8",
);

describe("markets cockpit routes", () => {
  it("redirects the old Markets URLs onto the cockpit", () => {
    expect(availabilityPage).toContain('redirect("/markets")');
    expect(appMenuPage).toContain('redirect("/markets")');
    expect(availabilityPage).not.toContain("MarketAvailabilityPanel");
    expect(appMenuPage).not.toContain("AppMenuPanel");
  });

  it("sends an unknown ISO to the index instead of folding to TH", () => {
    expect(countryPage).toContain("parseMarketCockpitIso2");
    expect(countryPage).toContain('redirect("/markets")');
    expect(countryPage).not.toContain("toMarket");
    expect(countryPage).not.toContain('iso2 ?? "TH"');
    expect(countryPage).not.toContain('?? "TH"');
  });

  it("scopes chrome save to the selected market on one PATCH", () => {
    expect(chromePanel).toContain("market: selected");
    expect(chromePanel).toContain("updateAppChrome");
  });

  it("exposes Create country on the markets index", () => {
    expect(countryWorkspace).toBeTruthy();
    const createCountryForm = readFileSync(
      new URL("./CreateCountryForm.tsx", import.meta.url),
      "utf8",
    );
    expect(createCountryForm).toContain("createCountry");
    expect(createCountryForm).toContain("COUNTRY_LOCALE_PACKS");
    expect(createCountryForm).toContain("identity until a catalog lands");
    expect(
      readFileSync(new URL("./MarketsIndex.tsx", import.meta.url), "utf8"),
    ).toContain("CreateCountryForm");
    expect(
      readFileSync(new URL("./MarketsIndex.tsx", import.meta.url), "utf8"),
    ).not.toContain("GCash");
  });

  it("composes brand membership on the country page", () => {
    expect(countryWorkspace).toContain("MarketSupplyPanel");
    expect(countryWorkspace).toContain("<MarketSupplyPanel market={market} />");
  });

  it("composes home layout on the country page, not as occupancy-only", () => {
    expect(countryWorkspace).toContain("HomeLayoutPanel");
    expect(countryWorkspace).toContain("<HomeLayoutPanel market={market} />");
    expect(homeLayoutPanel).toContain("saveHomeLayout");
    expect(homeLayoutPanel).toContain("market, modules: draft");
    expect(homeLayoutPanel).not.toContain("made_up_rail");
  });

  it("country social-login save never omits market", () => {
    expect(authMatrix).toContain(
      "patchAuthProviderAvailability(changes, market)",
    );
    expect(authMatrix).toContain("getAuthProviderAvailability(market)");
    expect(authMatrix).toContain("authProviderAvailabilityQueryKey(market)");
  });
});
