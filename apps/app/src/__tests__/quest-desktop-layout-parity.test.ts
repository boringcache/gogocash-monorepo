import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

import { describe, expect, it } from "vitest";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(testDir, "../..");

function readMobileFile(relativePath: string) {
  return fs.readFileSync(path.join(mobileRoot, relativePath), "utf8");
}

// Collapse all whitespace runs so JSX-structure assertions are indentation-agnostic.
function normalizeSource(source: string) {
  return source.replace(/\s+/g, " ");
}

// Desktop quest layout parity (regression guard).
//
// Prod layout: how-to full-width above an equal two-column row —
// Tasks | My Rank + scrollable GoGoQuest leaderboard (~20 ranks).
// Columns keep minWidth: 0 so RN-web flex cannot collapse a sibling to width 0.
describe("Quest desktop two-column layout parity", () => {
  const questScreen = readMobileFile("src/screens/CustomerQuestScreen.tsx");
  const designFile = readMobileFile("src/design/webDesignParity.ts");
  const normalized = normalizeSource(questScreen);

  it("desktop quest > given prod layout > then how-to sits full-width above the tasks|leaderboard split", () => {
    expect(normalized).toContain("{isDesktop ? ( <View style={styles.questGrid}>");
    expect(normalized).toContain("source={questMedia.howToEarn}");
    expect(questScreen).toContain("resolveQuestMediaSources");
    expect(normalized).toContain(
      '<View style={[styles.questGrid, styles.questGridDesktop]}>',
    );
    // Tasks column no longer nests the how-to image (that broke title/My Rank alignment).
    expect(normalized).toContain(
      '<View style={[styles.questColumn, styles.questColumnPrimary]}> <QuestTaskPanel />',
    );
  });

  it("desktop quest row > given the leaderboard sibling > then tips promo links to home Top Brands and ranks scroll", () => {
    expect(normalized).toContain(
      '<View style={[styles.questColumn, styles.questColumnRail]}>',
    );
    expect(normalized).toContain(
      "<QuestLeaderboardPanel mediaColumnWidth={leaderboardColumnWidth} promoSource={questMedia.promo} scrollable />",
    );
    expect(questScreen).toContain("HOME_TOP_BRANDS_HREF");
    expect(questScreen).not.toContain("hidePromo");
    expect(normalized).toContain("rankListScroll");
    expect(normalized).toContain("QUEST_LEADERBOARD_SCROLL_VISIBLE_ROWS = 10");
  });

  it("questColumn style > given a desktop split column > then both columns can shrink (minWidth:0) and stay equal width", () => {
    const block = questScreen.match(/questColumn:\s*\{([^}]*)\}/);
    expect(block, "questColumn style block should exist").not.toBeNull();
    const body = block?.[1] ?? "";
    expect(body).toContain("minWidth: 0");
    expect(questScreen).toContain("QUEST_DESKTOP_PRIMARY_FLEX = 1");
    expect(questScreen).toContain("QUEST_DESKTOP_RAIL_FLEX = 1");
  });

  it("desktop quest > given two-column layout > then the How to win / Tasks / Leaderboard tab strip is not rendered", () => {
    expect(normalized).toContain("{isDesktop ? null : ( <View style={styles.tabStrip}>");
  });

  it("desktop leaderboard > given many participants > then trophies stop after top 5 and the fixture lists ~20 ranks", () => {
    expect(normalized).toContain("QUEST_TROPHY_REWARD_TOP_N");
    expect(questScreen).not.toContain("quest-rank/rank6_10.png");
    expect(questScreen).not.toContain("questRank6to10");
    // Design fixture must be long enough for the scrollable ~20-person rail.
    const rowCount = (designFile.match(/rank:\s*\d+/g) ?? []).length;
    expect(rowCount).toBeGreaterThanOrEqual(20);
  });

  it("quest task list > given premium compact sizing > then rows and points chips stay dense", () => {
    const title = questScreen.match(/taskTitle:\s*\{([^}]*)\}/)?.[1] ?? "";
    const row = questScreen.match(/taskRow:\s*\{([^}]*)\}/)?.[1] ?? "";
    const logo = questScreen.match(/taskLogo:\s*\{([^}]*)\}/)?.[1] ?? "";
    const pill = questScreen.match(/taskPointsPill:\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(title).toContain("fontSize: 18");
    expect(row).toContain("minHeight: 52");
    expect(logo).toMatch(/height:\s*36/);
    expect(logo).toMatch(/width:\s*36/);
    expect(pill).toContain("minHeight: 22");
    expect(pill).toContain("borderWidth: 1");
    expect(pill).toContain("primarySoft");
    expect(normalized).toContain(
      'const label = points.replace(/\\s*Points\\b/i, "").trim();',
    );
    expect(normalized).toContain("accessibilityLabel={points}");
  });
});
