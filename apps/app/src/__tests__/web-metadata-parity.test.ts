import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(testDir, "../..");
const publicDir = path.join(mobileRoot, "public");

function readPublicFile(fileName: string) {
  return fs.readFileSync(path.join(publicDir, fileName));
}

function readPublicText(fileName: string) {
  return readPublicFile(fileName).toString("utf8");
}

/** Read IHDR width/height from a PNG buffer (no native deps). */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(
    true,
  );
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

/**
 * COMMITTED public assets only — icons, the manifest, the HTML shell. The
 * generated per-environment files (robots.txt, sitemap.xml) moved to
 * web-metadata-content.test.ts, which asserts the generator instead of reading
 * whatever the last `export:web` happened to leave on disk.
 */
describe("GoGoCash Expo web metadata parity", () => {
  it("web metadata parity > given the Next.js browser identity contract > then Expo public files expose matching GoGoCash icons and manifest", () => {
    const expectedFiles = [
      "favicon.ico",
      "favicon-16x16.png",
      "favicon-32x32.png",
      "apple-touch-icon.png",
      "android-chrome-192x192.png",
      "android-chrome-512x512.png",
      "site.webmanifest",
      "index.html",
      "home/banner.webp",
    ];
    // robots.txt and sitemap.xml are deliberately absent: they are generated
    // per-environment at build time and gitignored, so they do not exist in a
    // fresh checkout. Their content is asserted in web-metadata-content.test.ts.

    for (const fileName of expectedFiles) {
      expect(fs.existsSync(path.join(publicDir, fileName)), fileName).toBe(true);
    }

    expect([...readPublicFile("favicon.ico").subarray(0, 4)]).toEqual([0, 0, 1, 0]);

    const manifest = JSON.parse(readPublicText("site.webmanifest")) as {
      background_color: string;
      display: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
      id?: string;
      lang?: string;
      name: string;
      scope?: string;
      short_name: string;
      start_url: string;
      theme_color: string;
    };

    expect(manifest).toMatchObject({
      background_color: "#ffffff",
      display: "standalone",
      id: "/",
      lang: "en",
      name: "GoGoCash",
      scope: "/",
      short_name: "GoGoCash",
      start_url: "/",
      theme_color: "#00B14F",
    });
    expect(manifest.icons).toEqual([
      {
        src: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ]);

    // Pixel sizes must match filenames so iOS/Android home-screen installs stay sharp.
    expect(pngSize(readPublicFile("favicon-16x16.png"))).toEqual({ width: 16, height: 16 });
    expect(pngSize(readPublicFile("favicon-32x32.png"))).toEqual({ width: 32, height: 32 });
    expect(pngSize(readPublicFile("apple-touch-icon.png"))).toEqual({
      width: 180,
      height: 180,
    });
    expect(pngSize(readPublicFile("android-chrome-192x192.png"))).toEqual({
      width: 192,
      height: 192,
    });
    expect(pngSize(readPublicFile("android-chrome-512x512.png"))).toEqual({
      width: 512,
      height: 512,
    });

    const html = readPublicText("index.html");
    expect(html).toContain("<title>%WEB_TITLE%</title>");
    expect(html).toContain('<meta name="description" content="GoGoCash is a cashback platform');
    expect(html).toContain('<meta name="theme-color" content="#00B14F"');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes"');
    expect(html).toContain('<link rel="manifest" href="/site.webmanifest"');
    expect(html).toContain('<link rel="icon" href="/favicon.ico" sizes="any"');
    expect(html).toContain('<link rel="shortcut icon" href="/favicon.ico"');
    expect(html).toContain(
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png"',
    );
    expect(html).toContain(
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"',
    );
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"');
    expect(html).toContain('<meta property="og:site_name" content="GoGoCash"');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
    expect(html).toContain('<meta property="og:image" content="/home/banner.webp"');
    // Share-preview tagline (founder 2026-07-22): "Earn Cash on Every Spend" — the cashback
    // brand earns you cash back. Pin both og + twitter titles and guard the old "Save" copy.
    expect(html).toContain(
      '<meta property="og:title" content="GoGoCash - Earn Cash on Every Spend"'
    );
    expect(html).toContain(
      '<meta name="twitter:title" content="GoGoCash - Earn Cash on Every Spend"'
    );
    expect(html).not.toContain("Save Cash on Every Spend");
    // Share-preview image dimensions + alt + type (2026-07-23): og:image:width/height let
    // iMessage/Facebook render the card on first fetch instead of guessing; alt aids a11y.
    expect(html).toContain('<meta property="og:image:width" content="1200"');
    expect(html).toContain('<meta property="og:image:height" content="630"');
    expect(html).toContain('<meta property="og:image:alt" content="GoGoCash — Earn Cashback on Every Spend"');
    expect(html).toContain('<meta property="og:type" content="website"');
    expect(html).toContain('<meta name="twitter:image:alt" content="GoGoCash — Earn Cashback on Every Spend"');
  });

});
