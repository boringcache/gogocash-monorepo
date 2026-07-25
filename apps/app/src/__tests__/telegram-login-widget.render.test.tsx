import { afterEach, describe, expect, it, vi } from "vitest";

import { requestTelegramLogin } from "@mobile/auth/telegramLogin";

/**
 * The Telegram Login Widget is configured entirely through `data-*` attributes on
 * the script tag it injects, so the only way to pin the scope we ask users for is
 * to inject it and read the tag back. Needs a real DOM, hence the render harness
 * rather than the node-env unit suite.
 *
 * The element is captured at `createElement` time: happy-dom refuses to load the
 * remote widget script and fires `error` the moment it is connected, which makes
 * the overlay tear itself down again before a DOM query could reach it. The
 * attributes are all set before that, and they are what this asserts.
 */
function captureWidgetScript(): () => HTMLScriptElement {
  const scripts: HTMLScriptElement[] = [];
  const createElement = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions,
  ) => {
    const element = createElement(tagName, options);
    if (tagName === "script") scripts.push(element as HTMLScriptElement);
    return element;
  }) as typeof document.createElement);

  // The widget script never loads under happy-dom, so the promise always
  // rejects; the rejection is not what is under test here.
  void requestTelegramLogin("gogocash_login_bot").catch(() => undefined);

  return () => {
    const script = scripts.at(-1);
    if (!script) throw new Error("Telegram widget script was never created");
    return script;
  };
}

describe("telegram login widget > injected script attributes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.getElementById("gogocash-telegram-login-overlay")?.remove();
    delete window.onGoGoCashTelegramAuth;
  });

  it("does not request write access (#620B)", () => {
    // `data-request-access="write"` asks the user to let the bot MESSAGE them.
    // Sign-in needs none of it — the signed callback we consume is byte-identical
    // either way — and it is the scariest line in the Telegram consent dialog.
    // Least privilege on a login button: ask for nothing beyond identity.
    const script = captureWidgetScript()();

    expect(script.getAttribute("data-request-access")).toBeNull();
    expect(script.outerHTML).not.toContain("request-access");
  });

  it("still configures the bot and callback the flow depends on", () => {
    // Guards the negative assertion above from passing because the widget
    // silently stopped being configured at all.
    const script = captureWidgetScript()();

    expect(script.getAttribute("data-telegram-login")).toBe(
      "gogocash_login_bot",
    );
    expect(script.getAttribute("data-onauth")).toBe(
      "onGoGoCashTelegramAuth(user)",
    );
    expect(script.getAttribute("src")).toContain(
      "telegram.org/js/telegram-widget.js",
    );
  });
});
