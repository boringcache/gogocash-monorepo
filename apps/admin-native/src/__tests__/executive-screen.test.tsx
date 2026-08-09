// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import {
  SCREEN_REGISTRY,
  resolveScreenTarget,
} from "@admin/migration/screenRegistry";

describe("/executive", () => {
  it("is ported from real endpoints, not from the fixture file", () => {
    const entry = SCREEN_REGISTRY.find((e) => e.route === "/executive");
    expect(entry?.status).toBe("ported");
    // It was previously `blocked` because the web screen renders 284 lines of
    // fixtures. The native screen sources only what an endpoint can answer.
    expect(entry?.blockedReason).toBeUndefined();
  });

  it("is reachable natively — it is a read-only screen", () => {
    expect(resolveScreenTarget("/executive")).toEqual({ target: "native" });
  });
});
