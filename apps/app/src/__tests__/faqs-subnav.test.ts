import { describe, expect, it } from "vitest";

import {
  buildFaqsSectionHref,
  isFaqsSubNavItemActive,
  parseFaqsSectionParam,
  shouldAutoExpandFaqsSubNav,
} from "@mobile/navigation/profileSectionNav";
import { customerFaqGroups } from "@mobile/design/faqCatalog";

/**
 * FAQs rail accordion — same submenu pattern as the Profile accordion:
 * one parent row, one sub-item per FAQ group, auto-expanded on /faqs,
 * active state following the selected section.
 */
describe("FAQs rail submenu", () => {
  it("every FAQ group carries a stable section id", () => {
    const ids = customerFaqGroups({}).map((group) => group.id);
    expect(ids).toEqual(["cashback", "referral", "membership"]);
  });

  it("parses the section param defensively", () => {
    expect(parseFaqsSectionParam("referral")).toBe("referral");
    expect(parseFaqsSectionParam(["referral", "cashback"])).toBe("referral");
    expect(parseFaqsSectionParam(undefined)).toBeNull();
    expect(parseFaqsSectionParam("nope")).toBeNull();
    expect(parseFaqsSectionParam(42)).toBeNull();
  });

  it("builds section hrefs on the FAQs route", () => {
    expect(buildFaqsSectionHref("cashback")).toBe("/faqs?section=cashback");
  });

  it("keeps the accordion open anywhere on /faqs", () => {
    expect(shouldAutoExpandFaqsSubNav("/faqs")).toBe(true);
    expect(shouldAutoExpandFaqsSubNav("/faqs?section=referral")).toBe(true);
    expect(shouldAutoExpandFaqsSubNav("/wallet")).toBe(false);
    expect(shouldAutoExpandFaqsSubNav(null)).toBe(false);
  });

  it("highlights only the selected section", () => {
    expect(
      isFaqsSubNavItemActive("/faqs", "referral", "/faqs?section=referral"),
    ).toBe(true);
    expect(
      isFaqsSubNavItemActive("/faqs", "referral", "/faqs?section=cashback"),
    ).toBe(false);
    expect(
      isFaqsSubNavItemActive("/wallet", "referral", "/faqs?section=referral"),
    ).toBe(false);
  });
});
