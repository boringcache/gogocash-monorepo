import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const subnavs = [
  "src/components/common/SectionTabs.tsx",
  "src/components/layout/SectionSubNav.tsx",
  "src/components/offer/OffersManagementTabs.tsx",
  "src/components/conversion/ConversionSubNav.tsx",
] as const;

describe("admin section subnavs", () => {
  it("given the phone/tablet tab rows > then each uses the shared sideways scroller", () => {
    for (const rel of subnavs) {
      const source = readFileSync(resolve(process.cwd(), rel), "utf8");
      expect(source, rel).toContain("ADMIN_SUBNAV_SCROLL_CLASS");
      expect(source, rel).toContain("ADMIN_SUBNAV_TAB_CLASS");
      expect(source, rel).not.toContain("flex flex-wrap gap-2 border-b");
    }
  });
});
