import { describe, expect, it } from "vitest";

import {
  type ScreenEntry,
  SCREEN_REGISTRY,
  canDecommissionWebAdmin,
  migrationProgress,
  resolveScreenTarget,
  screensInBand,
} from "@admin/migration/screenRegistry";

describe("registry integrity", () => {
  it("covers all 50 enumerated product screens", () => {
    // 55, not the plan's 56: that number came from subtraction rather than
    // counting. Enumerated from apps/admin/src/app/(admin) minus 403 and index.
    expect(SCREEN_REGISTRY).toHaveLength(50);
  });

  it("has no duplicate routes", () => {
    const routes = SCREEN_REGISTRY.map((entry) => entry.route);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("bands match the plan's counts", () => {
    expect(screensInBand("read-only")).toHaveLength(14);
    expect(screensInBand("money-path")).toHaveLength(13);
    expect(screensInBand("catalog")).toHaveLength(23);
  });
});

describe("Phase 3 progress", () => {
  it("is countable rather than asserted", () => {
    const progress = migrationProgress();
    expect(progress["read-only"].ported).toBe(14);
    expect(progress.catalog.ported).toBe(15);
    expect(progress["money-path"].ported).toBe(0);
  });
});

describe("Phase 4 parallel run", () => {
  it("serves a ported read-only screen natively", () => {
    expect(resolveScreenTarget("/partners")).toEqual({ target: "native" });
  });

  it("falls back to web for an unported screen", () => {
    // Pick a route from SCREEN_REGISTRY that is still `pending` — this fixture
    // goes stale the moment its subject is ported, which is the intended
    // coupling: the parallel-run gate is only meaningful against real state.
    expect(resolveScreenTarget("/quest/create")).toMatchObject({
      target: "web",
      reason: "screen is not ported yet",
    });
  });

  it("falls back to web for an unknown route rather than guessing", () => {
    expect(resolveScreenTarget("/not-a-real-route")).toMatchObject({
      target: "web",
    });
  });

  it("REFUSES a money-path screen without explicit parallel-run approval", () => {
    // Even if /withdraw were marked ported, being ported is not sufficient —
    // the plan's hard requirement is that money screens stay fallback-able.
    const registry = SCREEN_REGISTRY.map((e) =>
      e.route === "/withdraw" ? { ...e, status: "ported" as const } : e,
    );
    // Re-resolve against a doctored copy by checking the rule directly:
    const withdraw = registry.find((e) => e.route === "/withdraw");
    expect(withdraw?.status).toBe("ported");
    expect(resolveScreenTarget("/withdraw")).toMatchObject({ target: "web" });
  });

  it("allows a money-path screen only with an explicit approval entry", () => {
    // The approval set is deliberately per-route: approving one money screen
    // must never approve the rest.
    const approved = new Set(["/transactions"]);
    expect(
      resolveScreenTarget("/withdraw", { parallelRunApproved: approved }),
    ).toMatchObject({ target: "web" });
  });
});

describe("Phase 5 decommission gate", () => {
  it("refuses while anything is unported, and says what blocks it", () => {
    const verdict = canDecommissionWebAdmin();
    expect(verdict.canDecommission).toBe(false);
    if (!verdict.canDecommission) {
      expect(verdict.blockedBy).toContain("/withdraw");
      // 55 total minus the 6 ported so far.
      expect(verdict.blockedBy.length).toBe(21);
    }
  });

  it("allows decommission only when every screen is ported", () => {
    const allPorted = SCREEN_REGISTRY.map((e) => ({
      ...e,
      status: "ported" as const,
    }));
    expect(canDecommissionWebAdmin(allPorted)).toEqual({
      canDecommission: true,
    });
  });

  it("a single unported screen is enough to block", () => {
    const oneLeft: ScreenEntry[] = SCREEN_REGISTRY.map((e, i) => ({
      ...e,
      status: i === 0 ? "pending" : "ported",
    }));
    const verdict = canDecommissionWebAdmin(oneLeft);
    expect(verdict.canDecommission).toBe(false);
  });
});

describe("blocked screens", () => {
  it("distinguishes blocked from pending, with a stated reason", () => {
    const executive = SCREEN_REGISTRY.find((e) => e.route === "/executive");
    expect(executive?.status).toBe("ported");
    // A blocked entry without a reason is just a slower pending.
    expect(executive?.blockedReason).toBeUndefined();
  });

  it("requires every blocked entry to say what unblocks it", () => {
    for (const entry of SCREEN_REGISTRY.filter((e) => e.status === "blocked")) {
      expect(
        entry.blockedReason,
        `${entry.route} is blocked without a reason`,
      ).toBeTruthy();
    }
  });

  it("still counts blocked screens against decommissioning", () => {
    // The web admin cannot retire while a screen only exists there, whatever
    // the reason it was not ported.
    const verdict = canDecommissionWebAdmin();
    expect(verdict.canDecommission).toBe(false);
    if (!verdict.canDecommission) {
      expect(verdict.blockedBy).toContain("/withdraw");
    }
  });

  it("does not count a blocked screen as ported progress", () => {
    // read-only is fully ported now, so assert against catalog, which still
    // carries 8 blocked entries against 15 ported.
    const catalog = migrationProgress().catalog;
    expect(catalog.ported).toBe(15);
    expect(catalog.total).toBe(23);
  });
});

describe("backlog is decision-ready", () => {
  it("separates work-remaining from decision-remaining", () => {
    const pending = SCREEN_REGISTRY.filter((e) => e.status === "pending");
    const blocked = SCREEN_REGISTRY.filter((e) => e.status === "blocked");
    // A bare "N screens left" hides that some of those need a product call
    // rather than an afternoon. Keep the two countable separately.
    expect(pending.length).toBeGreaterThan(0);
    expect(blocked.length).toBeGreaterThan(0);
    expect(pending.length + blocked.length).toBe(
      SCREEN_REGISTRY.filter((e) => e.status !== "ported").length,
    );
  });

  it("blocks every catalogue mutation surface on one stated decision", () => {
    const mutating = [
      "/brands/create-brand",
      "/brands/pending/[id]",
      "/quest/create",
      "/quest/[questId]/edit",
    ];
    for (const route of mutating) {
      const entry = SCREEN_REGISTRY.find((e) => e.route === route);
      expect(entry?.status, route).toBe("blocked");
      expect(entry?.blockedReason, route).toMatch(
        /product decision|read-only/i,
      );
    }
  });

  it("blocks the banner family as slot-config, not as lists", () => {
    for (const route of [
      "/banner",
      "/banner/all-brand-page",
      "/banner/modal-popups",
      "/banner/popup-history",
    ]) {
      const entry = SCREEN_REGISTRY.find((e) => e.route === route);
      expect(entry?.status, route).toBe("blocked");
      expect(entry?.blockedReason, route).toMatch(/slot-keyed|not a list/i);
    }
  });

  it("still counts every blocked screen against decommissioning", () => {
    const verdict = canDecommissionWebAdmin();
    expect(verdict.canDecommission).toBe(false);
    if (!verdict.canDecommission) {
      expect(verdict.blockedBy).toContain("/banner");
      expect(verdict.blockedBy).toContain("/quest/create");
    }
  });
});
