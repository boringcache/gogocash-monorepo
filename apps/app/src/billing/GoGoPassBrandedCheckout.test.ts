import { describe, expect, it } from "vitest";

import { translateCopy } from "@mobile/i18n/messages";

describe("GoGoPassBrandedCheckout copy", () => {
  it("reuses reviewed Thai for Close rather than adding a new English string", () => {
    expect(translateCopy("Close", "th")).toBe("ปิด");
    expect(translateCopy("Best value", "th")).not.toBe("Best value");
    expect(
      translateCopy("Start free for 3 months — then ฿490/year", "th"),
    ).not.toBe("Start free for 3 months — then ฿490/year");
    expect(
      translateCopy("Start free for 3 months — then ฿49/month", "th"),
    ).not.toBe("Start free for 3 months — then ฿49/month");
    expect(
      translateCopy("3 months free, then ฿49/mo — cancel anytime", "th"),
    ).not.toBe("3 months free, then ฿49/mo — cancel anytime");
    expect(translateCopy("฿49/mo", "th")).toBe("฿49/เดือน");
    expect(translateCopy("฿490/yr", "th")).toBe("฿490/ปี");
    expect(translateCopy("Restore purchases", "th")).not.toBe(
      "Restore purchases",
    );
    expect(translateCopy("฿49/mo", "th")).toBe("฿49/เดือน");
    expect(translateCopy("฿490/yr", "th")).toBe("฿490/ปี");
    expect(
      translateCopy(
        "New members get 3 months free. After the trial, you are billed at the selected plan price in THB.",
        "th",
      ),
    ).not.toBe(
      "New members get 3 months free. After the trial, you are billed at the selected plan price in THB.",
    );
  });
});
