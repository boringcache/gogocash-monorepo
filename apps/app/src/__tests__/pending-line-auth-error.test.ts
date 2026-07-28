// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import {
  consumePendingLineAuthError,
  peekPendingLineAuthError,
  resetPendingLineAuthErrorForTests,
  setPendingLineAuthError,
} from "@mobile/auth/pendingLineAuthError";

describe("pendingLineAuthError (#1053)", () => {
  afterEach(() => {
    resetPendingLineAuthErrorForTests();
  });

  it("given a callback failure payload > then peek reads it and consume clears it once", () => {
    setPendingLineAuthError({
      body: "Return to sign in and try LINE again.",
      kind: "session-expired",
      title: "LINE sign-in expired",
    });

    expect(peekPendingLineAuthError()).toEqual({
      body: "Return to sign in and try LINE again.",
      kind: "session-expired",
      title: "LINE sign-in expired",
    });

    expect(consumePendingLineAuthError()).toEqual({
      body: "Return to sign in and try LINE again.",
      kind: "session-expired",
      title: "LINE sign-in expired",
    });
    expect(peekPendingLineAuthError()).toBeNull();
    expect(consumePendingLineAuthError()).toBeNull();
  });

  it("given sessionStorage is available > then survives an in-memory reset of only the memory flag", () => {
    setPendingLineAuthError({
      body: "Something went wrong. Please try again.",
      kind: "error",
      title: "Could not sign in with LINE",
    });

    expect(window.sessionStorage.getItem("gogocash.pendingLineAuthError.v1")).toBeTruthy();
    expect(peekPendingLineAuthError()?.kind).toBe("error");
  });
});
