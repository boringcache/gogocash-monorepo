import { describe, expect, it } from "vitest";

import { isPublicPath } from "./proxy";

describe("isPublicPath", () => {
  it("allows unauthenticated password-reset and invite routes", () => {
    for (const path of [
      "/forgot-password",
      "/reset-password",
      "/accept-invite",
    ]) {
      expect(isPublicPath(path)).toBe(true);
    }
  });

  it("serves the build-time env manifest unauthenticated", () => {
    // #646: scripts/railway-acceptance.sh reads /env-manifest.json from CI to
    // detect a cross-environment image reuse. It has no admin session, so
    // behind auth the release guard only ever sees a 307 to /signin.
    expect(isPublicPath("/env-manifest.json")).toBe(true);
  });

  it("still protects authenticated admin routes", () => {
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/users")).toBe(false);
  });
});
