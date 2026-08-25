// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminPaginationBar } from "./AdminPaginationBar";
import { TablePagination } from "./TablePagination";
import Button from "../ui/button/Button";
import PrimaryButton from "../ui/button/PrimaryButton";
import SecondaryButton from "../ui/button/SecondaryButton";
import { controlSystemViolations } from "../../../scripts/control-system.mjs";

afterEach(cleanup);

/**
 * Pagination is the last shared control off the size ladder.
 *
 * The lint gate could not catch it: it judges heights by CLASS, and both of
 * these produced their height from padding — `px-3 py-1.5` measuring 34px in
 * TablePagination, and a fixed `h-7` from `SUPPORT_BUTTON_CLASS` in
 * AdminPaginationBar. The gate reported both files clean and was right to, but
 * 34px is a third size beside 36 and 28, and a bare `h-7` is 28px on a phone
 * too, which is below a comfortable tap target.
 *
 * These assertions are the gate the linter cannot be. They check the ladder
 * directly, so a padding-derived height cannot creep back in unnoticed.
 */
const LADDER_S = { bare: "h-9", guarded: "lg:h-7" };

function heightClasses(el: Element) {
  const cls = String(el.className);
  return {
    bare: cls.split(/\s+/).filter((c) => /^h-\d+$/.test(c)),
    guarded: cls.split(/\s+/).filter((c) => /^lg:h-\d+$/.test(c)),
    verticalPadding: cls.split(/\s+/).filter((c) => c.startsWith("py-")),
  };
}

describe("TablePagination sits on the size ladder", () => {
  function renderIt() {
    return render(
      <TablePagination
        page={2}
        totalPages={5}
        firstShown={21}
        lastShown={40}
        total={95}
        noun="offers"
        onPageChange={vi.fn()}
      />,
    );
  }

  it.each(["Previous", "Next"])(
    "given the %s step > then it carries the S ladder and no padding height",
    (label) => {
      renderIt();

      const h = heightClasses(screen.getByRole("button", { name: label }));
      expect(h.bare).toEqual([LADDER_S.bare]);
      expect(h.guarded).toEqual([LADDER_S.guarded]);
      expect(h.verticalPadding).toEqual([]);
    },
  );

  it("given a page number > then it carries the S ladder and no padding height", () => {
    renderIt();

    const h = heightClasses(screen.getByRole("button", { name: "Page 3" }));
    expect(h.bare).toEqual([LADDER_S.bare]);
    expect(h.guarded).toEqual([LADDER_S.guarded]);
    expect(h.verticalPadding).toEqual([]);
  });

  /**
   * The current page keeps its own brand treatment — it is a selected state,
   * not a role — but it must still be the same height as its neighbours.
   */
  it("given the current page > then it is the same height as the others", () => {
    renderIt();

    const current = screen.getByRole("button", { name: "Page 2" });
    const other = screen.getByRole("button", { name: "Page 3" });
    expect(heightClasses(current).bare).toEqual(heightClasses(other).bare);
    expect(heightClasses(current).guarded).toEqual(
      heightClasses(other).guarded,
    );
  });

  it("given any pagination control > then the lint gate still finds nothing", () => {
    renderIt();

    for (const button of screen.getAllByRole("button")) {
      expect(controlSystemViolations(String(button.className))).toEqual([]);
    }
  });
});

describe("AdminPaginationBar sits on the size ladder", () => {
  function renderIt() {
    return render(
      <AdminPaginationBar
        page={2}
        totalPages={5}
        limit={20}
        total={95}
        onPageChange={vi.fn()}
      />,
    );
  }

  it.each(["Previous", "Next"])(
    "given the %s step > then it steps up on touch instead of staying 28px",
    (label) => {
      renderIt();

      const h = heightClasses(screen.getByRole("button", { name: label }));
      expect(h.bare).toEqual([LADDER_S.bare]);
      expect(h.guarded).toEqual([LADDER_S.guarded]);
    },
  );
});

/**
 * The legacy primitives, which most unconverted screens still use.
 *
 * Each carried a BARE height the gate accepts — `h-11` and `h-9` are both
 * on-ladder rungs — while meaning one fixed size at every width. PrimaryButton
 * was 44px on a desktop where L is 36px; SecondaryButton was 36px on a phone
 * where L steps up to 44px. Putting the ladder in the shared primitive means
 * every call site not yet converted inherits the right sizes.
 */
describe("the legacy primitives carry the L ladder", () => {
  it.each([
    ["PrimaryButton", <PrimaryButton key="p">Create</PrimaryButton>],
    ["SecondaryButton", <SecondaryButton key="s">Edit</SecondaryButton>],
  ])("given a %s > then it is 44px on touch and 36px from lg up", (_n, el) => {
    render(el);

    const cls = String(screen.getByRole("button").className);
    expect(cls.split(/\s+/).filter((c) => /^h-\d+$/.test(c))).toEqual(["h-11"]);
    expect(cls.split(/\s+/).filter((c) => /^lg:h-\d+$/.test(c))).toEqual([
      "lg:h-9",
    ]);
  });
});

/**
 * The generic `Button`, the most-used legacy primitive at 30 files.
 *
 * Both of its sizes were padding-derived — `py-3` measured 44px and `py-3.5`
 * 46px — with no height class at all, which is exactly what the gate cannot
 * see. Under two sizes both are L, so they share the ladder and differ only in
 * horizontal padding.
 */
describe("the generic Button carries the L ladder", () => {
  it.each(["sm", "md"] as const)(
    "given size %s > then it is 44px on touch and 36px from lg up",
    (size) => {
      render(<Button size={size}>Save</Button>);

      const cls = String(screen.getByRole("button").className);
      expect(cls.split(/\s+/).filter((c) => /^h-\d+$/.test(c))).toEqual([
        "h-11",
      ]);
      expect(cls.split(/\s+/).filter((c) => /^lg:h-\d+$/.test(c))).toEqual([
        "lg:h-9",
      ]);
      expect(cls.split(/\s+/).filter((c) => c.startsWith("py-"))).toEqual([]);
    },
  );
});
