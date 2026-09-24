import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, {
  type AcceptedPlugin,
  type AtRule,
  type Root,
  type Rule,
} from "postcss";
import tailwind from "@tailwindcss/postcss";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * The MCB Detail modal rendered full-bleed with zero padding, and so did every
 * other centred modal: the `dialog.admin-native-dialog` reset declares
 * `padding: 0; max-width: none`, and it sat at the top level of globals.css.
 * Tailwind v4 emits utilities into `@layer utilities`, and unlayered CSS beats
 * every layered rule whatever the specificity, so no `p-*` or `max-w-*` on a
 * modal could ever apply.
 *
 * A first fix wrapped the selector in a zero-specificity `:where()` and pinned
 * that with a source-text regex. The regex passed and the modal stayed broken,
 * because specificity is only compared inside one layer. So this test does not
 * read the source: it compiles the real stylesheet the way the app builds it
 * and checks the cascade order of the rules that actually compete.
 */
describe("native dialog reset vs utilities, as compiled CSS", () => {
  const adminRoot = resolve(__dirname, "../../../..");
  let root: Root;

  beforeAll(async () => {
    const from = resolve(adminRoot, "src/app/globals.css");
    const source = `${readFileSync(from, "utf8")}\n@source inline("p-6 max-w-sm sm:max-w-sm");\n`;
    const plugin = tailwind({
      base: adminRoot,
      optimize: false,
    }) as AcceptedPlugin;
    const result = await postcss([plugin]).process(source, { from });
    root = postcss.parse(result.css);
  }, 60_000);

  /** Layer names in declaration order, from the `@layer a, b, c;` statement. */
  const layerOrder = () => {
    const names: string[] = [];
    root.walkAtRules("layer", (at) => {
      if (!at.nodes) {
        for (const name of at.params.split(",")) names.push(name.trim());
      }
    });
    return names;
  };

  /**
   * Where a rule sits in the cascade: a later layer beats an earlier one, and
   * a rule in no layer beats them all.
   */
  const cascadeRank = (node: Rule) => {
    for (let at = node.parent; at && at.type !== "root"; at = at.parent) {
      if (at.type === "atrule" && (at as AtRule).name === "layer") {
        const index = layerOrder().indexOf((at as AtRule).params.trim());
        expect(index, "layer missing from the @layer order statement").not.toBe(
          -1,
        );
        return index;
      }
    }
    return Number.POSITIVE_INFINITY;
  };

  /** Every rule with a selector passing `matches` that declares `prop`. */
  const rulesDeclaring = (
    matches: (selector: string) => boolean,
    prop: string,
  ) => {
    const found: Rule[] = [];
    root.walkRules((rule) => {
      if (!rule.selectors.some((s) => matches(s.trim()))) return;
      if (rule.some((n) => n.type === "decl" && n.prop === prop)) {
        found.push(rule);
      }
    });
    return found;
  };

  /**
   * The reset however it is spelled — bare, inside :where(), or as a plain
   * class — so a rewrite of the selector cannot slip past the check. The
   * ::backdrop rule styles a different box and no utility competes with it.
   */
  const reset = (prop: string) => {
    const rules = rulesDeclaring(
      (s) => s.includes("admin-native-dialog") && !s.includes("::backdrop"),
      prop,
    );
    expect(rules, `no dialog reset declares ${prop}`).not.toHaveLength(0);
    return rules;
  };

  it.each([
    ["padding", ".p-6"],
    ["max-width", ".max-w-sm"],
  ])(
    "given the reset's %s > then a %s utility on the modal outranks it",
    (prop, utility) => {
      const utilities = rulesDeclaring((s) => s === utility, prop);
      expect(utilities, `${utility} produced no CSS rule`).toHaveLength(1);
      const utilityRank = cascadeRank(utilities[0]);

      for (const rule of reset(prop)) {
        expect(cascadeRank(rule)).toBeLessThan(utilityRank);
      }
    },
  );

  it("given the reset > then it is in a cascade layer, not at the top level", () => {
    // Stated on its own so the failure names the cause: at the top level the
    // reset beats every layer, which is the whole bug.
    for (const rule of [...reset("padding"), ...reset("max-width")]) {
      expect(cascadeRank(rule)).not.toBe(Number.POSITIVE_INFINITY);
    }
  });
});
