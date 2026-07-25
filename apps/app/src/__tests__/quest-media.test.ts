import { describe, expect, it } from "vitest";

import {
  pickLocalizedMedia,
  resolveQuestMediaSources,
} from "@mobile/quest/questMedia";
import type { QuestWindow } from "@mobile/quest/questRankMapper";

const fallbacks = {
  hero: 1,
  howToEarn: 2,
  promo: 3,
};

const window: QuestWindow = {
  startPath: "2026-07-01",
  endPath: "2026-07-31",
  bannerEn: "https://media-staging.gogocash.co/quest/banner-en.png",
  bannerTh: "https://media-staging.gogocash.co/quest/banner-th.png",
  subBannerEn: "https://media-staging.gogocash.co/quest/sub-en.png",
  subBannerTh: "https://media-staging.gogocash.co/quest/sub-th.png",
};

describe("pickLocalizedMedia", () => {
  it("prefers the active locale and falls back to the other", () => {
    expect(pickLocalizedMedia("en", "th-asset", "en-asset")).toBe("en-asset");
    expect(pickLocalizedMedia("th", "th-asset", "en-asset")).toBe("th-asset");
    expect(pickLocalizedMedia("en", "th-only", undefined)).toBe("th-only");
    expect(pickLocalizedMedia("th", undefined, "en-only")).toBe("en-only");
    expect(pickLocalizedMedia("en", undefined, undefined)).toBeUndefined();
  });
});

describe("resolveQuestMediaSources", () => {
  it("maps admin Banner → hero and Sub banner → how-to + promo", () => {
    const sources = resolveQuestMediaSources(window, "en", fallbacks);

    expect(sources.hero).toEqual({
      uri: expect.stringContaining("banner-en.png"),
    });
    expect(sources.howToEarn).toEqual({
      uri: expect.stringContaining("sub-en.png"),
    });
    expect(sources.promo).toEqual({
      uri: expect.stringContaining("sub-en.png"),
    });
  });

  it("uses Thai assets when locale is th", () => {
    const sources = resolveQuestMediaSources(window, "th", fallbacks);

    expect(sources.hero).toEqual({
      uri: expect.stringContaining("banner-th.png"),
    });
    expect(sources.howToEarn).toEqual({
      uri: expect.stringContaining("sub-th.png"),
    });
  });

  it("keeps bundled fixtures when the quest window has no media", () => {
    expect(
      resolveQuestMediaSources(
        { startPath: "2026-07-01", endPath: "2026-07-31" },
        "en",
        fallbacks,
      ),
    ).toEqual(fallbacks);
    expect(resolveQuestMediaSources(null, "en", fallbacks)).toEqual(fallbacks);
  });

  it("resolves Drive file ids to thumbnail URIs", () => {
    const sources = resolveQuestMediaSources(
      {
        startPath: "2026-07-01",
        endPath: "2026-07-31",
        bannerEn: "1j5ZVzJtHTAwP0XNrWWU70QxZs7Kld2Ns",
      },
      "en",
      fallbacks,
    );

    expect(sources.hero).toEqual({
      uri: expect.stringContaining(
        "drive.google.com/thumbnail?id=1j5ZVzJtHTAwP0XNrWWU70QxZs7Kld2Ns",
      ),
    });
    expect(sources.howToEarn).toBe(fallbacks.howToEarn);
  });
});
