// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_DOCK_CONTENT_PAD_CLASS,
  ADMIN_HEADER_BOTTOM_CSS_VAR,
  ADMIN_OVERLAY_GAP_CLASS,
  ADMIN_SUBNAV_SCROLL_CLASS,
  ADMIN_SUBNAV_TAB_CLASS,
  ADMIN_TABLE_SCROLL_CLASS,
  publishAdminHeaderBottom,
  scrollAdminSubnavTabIntoView,
} from "./adminResponsive";

describe("ADMIN_TABLE_SCROLL_CLASS", () => {
  it("given a wide table > then the wrapper is a sideways scroller that can shrink", () => {
    expect(ADMIN_TABLE_SCROLL_CLASS).toContain("overflow-x-auto");
    expect(ADMIN_TABLE_SCROLL_CLASS).toContain("min-w-0");
    expect(ADMIN_TABLE_SCROLL_CLASS).toContain("overscroll-x-contain");
  });
});

describe("ADMIN_DOCK_CONTENT_PAD_CLASS", () => {
  it("given the phone dock > then the page leaves room above it until desktop", () => {
    expect(ADMIN_DOCK_CONTENT_PAD_CLASS).toContain("5.5rem");
    expect(ADMIN_DOCK_CONTENT_PAD_CLASS).toContain("lg:pb-6");
  });

  it("admin layout mounts the dock and uses the pad class", () => {
    const layout = readFileSync(
      resolve(process.cwd(), "src/app/(admin)/layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("AdminDockNav");
    expect(layout).toContain("ADMIN_DOCK_CONTENT_PAD_CLASS");
  });

  it("admin layout does not use py-4, which would fight the dock bottom pad", () => {
    const layout = readFileSync(
      resolve(process.cwd(), "src/app/(admin)/layout.tsx"),
      "utf8",
    );
    expect(layout).not.toMatch(/\bpy-4\b/);
    expect(layout).toMatch(/\bpt-4\b/);
  });
});

describe("dock stacking", () => {
  it("sits above the dim overlay so More stays tappable, and below the side menu", () => {
    const dock = readFileSync(
      resolve(process.cwd(), "src/layout/AdminDockNav.tsx"),
      "utf8",
    );
    const backdrop = readFileSync(
      resolve(process.cwd(), "src/layout/Backdrop.tsx"),
      "utf8",
    );
    const sidebar = readFileSync(
      resolve(process.cwd(), "src/layout/AppSidebarContent.tsx"),
      "utf8",
    );
    expect(dock).toMatch(/\bz-40\b/);
    expect(dock).not.toMatch(/\bz-30\b/);
    expect(backdrop).toMatch(/\bz-40\b/);
    expect(sidebar).toMatch(/\bz-50\b/);
  });

  it("keeps the overlay and dimmer in the gap between header and dock", () => {
    expect(ADMIN_OVERLAY_GAP_CLASS).toContain(ADMIN_HEADER_BOTTOM_CSS_VAR);
    expect(ADMIN_OVERLAY_GAP_CLASS).toContain("7.5rem");
    expect(ADMIN_OVERLAY_GAP_CLASS).toContain("5.5rem");
    expect(ADMIN_OVERLAY_GAP_CLASS).not.toContain("top-16");
    const backdrop = readFileSync(
      resolve(process.cwd(), "src/layout/Backdrop.tsx"),
      "utf8",
    );
    const sidebar = readFileSync(
      resolve(process.cwd(), "src/layout/AppSidebarContent.tsx"),
      "utf8",
    );
    const layout = readFileSync(
      resolve(process.cwd(), "src/app/(admin)/layout.tsx"),
      "utf8",
    );
    expect(backdrop).toContain("ADMIN_OVERLAY_GAP_CLASS");
    expect(backdrop).not.toMatch(/\binset-0\b/);
    expect(sidebar).toContain("ADMIN_OVERLAY_GAP_CLASS");
    expect(sidebar).toMatch(/lg:h-screen/);
    expect(sidebar).toContain("overflow-hidden");
    expect(layout).not.toMatch(/relative z-10/);
    const header = readFileSync(
      resolve(process.cwd(), "src/layout/AppHeader.tsx"),
      "utf8",
    );
    expect(header).toContain("publishAdminHeaderBottom");
    const chart = readFileSync(
      resolve(process.cwd(), "src/components/ecommerce/StatisticsChart.tsx"),
      "utf8",
    );
    expect(chart).toContain("min-w-0 md:min-w-[640px]");
    expect(chart).not.toContain("min-w-[1000px]");
  });
});

describe("ADMIN_SUBNAV_SCROLL_CLASS", () => {
  it("given many section tabs > then the row swipes sideways instead of wrapping", () => {
    expect(ADMIN_SUBNAV_SCROLL_CLASS).toContain("flex-nowrap");
    expect(ADMIN_SUBNAV_SCROLL_CLASS).toContain("overflow-x-auto");
    expect(ADMIN_SUBNAV_TAB_CLASS).toContain("shrink-0");
  });
});

describe("publishAdminHeaderBottom", () => {
  it("given a header box > then it publishes the viewport bottom as a CSS variable", () => {
    const header = document.createElement("header");
    header.getBoundingClientRect = () =>
      ({
        bottom: 153.4,
        top: 32,
        height: 121.4,
        left: 0,
        right: 390,
        width: 390,
        x: 0,
        y: 32,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    publishAdminHeaderBottom(header);
    expect(
      document.documentElement.style.getPropertyValue(
        ADMIN_HEADER_BOTTOM_CSS_VAR,
      ),
    ).toBe("154px");
    publishAdminHeaderBottom(null);
    expect(
      document.documentElement.style.getPropertyValue(
        ADMIN_HEADER_BOTTOM_CSS_VAR,
      ),
    ).toBe("");
  });
});

describe("scrollAdminSubnavTabIntoView", () => {
  it("given a tab element > then it scrolls that tab into the row without throwing", () => {
    const el = document.createElement("a");
    const calls: unknown[] = [];
    el.scrollIntoView = ((opts?: unknown) => {
      calls.push(opts);
    }) as typeof el.scrollIntoView;
    scrollAdminSubnavTabIntoView(el);
    scrollAdminSubnavTabIntoView(null);
    expect(calls).toEqual([
      { inline: "center", block: "nearest", behavior: "instant" },
    ]);
  });
});
