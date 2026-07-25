import { describe, expect, it } from "vitest";

import { expoConversionRouteOwnership } from "@mobile/navigation/expoConversionMatrix";
// Plain .mjs build script (runs under bare `node` before `expo export`, so it
// cannot be TypeScript). Imported directly so these cases assert the SAME code
// the build runs — a re-implementation here would prove nothing about the
// shipped sitemap.
import {
  buildRobotsTxt,
  buildSitemapXml,
  SITEMAP_LOCALES,
} from "../../scripts/webMetadataContent.mjs";

/**
 * `sitemap.xml` and `robots.txt` are BUILD OUTPUTS whose content depends on
 * EXPO_PUBLIC_FRONTEND_URL, so they are generated (and gitignored), not
 * committed. These cases therefore assert the GENERATOR for an explicit site
 * URL instead of reading whatever happens to be on disk.
 *
 * The previous version read public/sitemap.xml and hard-coded the staging host,
 * which made it pass or fail based on which environment last ran
 * `npm run export:web`: a developer who built for any other environment got a
 * red suite for a reason unrelated to their change, and CI only escaped it
 * because its `app` job happens to run tests before the export step.
 */
const concreteCustomerRoutes = expoConversionRouteOwnership
  .filter((route) => route.owner === "expo_customer")
  .filter((route) => !route.webPath.includes("["));

describe("web metadata content generation", () => {
  it("given a site URL > emits one localized <loc> per concrete customer route", () => {
    const sitemap = buildSitemapXml("https://app-staging.gogocash.co");
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expected = concreteCustomerRoutes.flatMap((route) =>
      SITEMAP_LOCALES.map(
        (locale: string) =>
          `https://app-staging.gogocash.co/${locale}${
            route.webPath === "/" ? "" : route.webPath
          }`,
      ),
    );

    expect(sitemap).toContain(
      'urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    );
    expect(locs).toEqual(expected);
    expect(locs).toContain("https://app-staging.gogocash.co/en");
    expect(locs).toContain("https://app-staging.gogocash.co/th/privacy-policy");
  });

  it("never emits a dynamic route segment — a crawler cannot resolve `[id]`", () => {
    const sitemap = buildSitemapXml("https://app.gogocash.co");
    expect(sitemap).not.toContain("[");
    expect(sitemap).not.toContain("]");
  });

  it("XML-escapes the site URL so a stray & cannot corrupt the document", () => {
    // Absent escaping this yields a bare `&`, which makes the sitemap invalid
    // XML and silently unparseable by crawlers rather than visibly broken.
    const sitemap = buildSitemapXml("https://host.test/?a=1&b=2");
    expect(sitemap).toContain("&amp;");
    expect(sitemap).not.toMatch(/&(?!amp;|quot;|lt;|gt;)/);
  });

  it("tracks whichever site URL it is given, with no trailing slash", () => {
    // The generated artifact must never be assumed to hold the staging host:
    // that assumption is what made the old file-reading test order-dependent.
    const sitemap = buildSitemapXml("https://app.gogocash.co/");
    expect(sitemap).toContain("https://app.gogocash.co/en");
    expect(sitemap).not.toContain("gogocash.co//");
  });

  it("robots.txt allows all crawlers and points at the matching sitemap host", () => {
    expect(buildRobotsTxt("https://app.gogocash.co")).toBe(
      "User-agent: *\nAllow: /\n\nSitemap: https://app.gogocash.co/sitemap.xml\n",
    );
  });
});
