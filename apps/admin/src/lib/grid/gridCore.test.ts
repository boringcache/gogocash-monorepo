import { describe, expect, it } from "vitest";

import {
  applyGridState,
  compareValues,
  filterRows,
  initialGridState,
  pageInfo,
  paginateRows,
  sortRows,
  toggleSort,
  resolveValue,
  windowRows,
} from "./gridCore";

type Row = {
  id: string;
  amount: number | null;
  status: string;
  createdAt: Date;
};

const rows: Row[] = [
  {
    id: "a",
    amount: 300,
    status: "pending",
    createdAt: new Date("2026-01-03"),
  },
  {
    id: "b",
    amount: null,
    status: "approved",
    createdAt: new Date("2026-01-01"),
  },
  {
    id: "c",
    amount: 100,
    status: "pending",
    createdAt: new Date("2026-01-02"),
  },
  {
    id: "d",
    amount: 200,
    status: "rejected",
    createdAt: new Date("2026-01-04"),
  },
];

describe("compareValues", () => {
  it("sorts numbers numerically, not lexically", () => {
    expect(compareValues(9, 10)).toBeLessThan(0);
  });

  it("sorts dates chronologically", () => {
    expect(
      compareValues(new Date("2026-01-01"), new Date("2026-02-01")),
    ).toBeLessThan(0);
  });

  it("puts missing values last regardless of the other operand", () => {
    expect(compareValues(null, 5)).toBeGreaterThan(0);
    expect(compareValues(5, null)).toBeLessThan(0);
    expect(compareValues(undefined, "x")).toBeGreaterThan(0);
    expect(compareValues("", "x")).toBeGreaterThan(0);
    expect(compareValues(null, undefined)).toBe(0);
  });

  it("handles NaN without producing an unstable comparator", () => {
    expect(compareValues(Number.NaN, 1)).toBeGreaterThan(0);
    expect(compareValues(1, Number.NaN)).toBeLessThan(0);
    expect(compareValues(Number.NaN, Number.NaN)).toBe(0);
  });

  it("compares strings naturally so item-10 follows item-9", () => {
    expect(compareValues("item-9", "item-10")).toBeLessThan(0);
  });
});

describe("sortRows", () => {
  it("keeps missing values last in BOTH directions", () => {
    const asc = sortRows(rows, { key: "amount", direction: "asc" });
    const desc = sortRows(rows, { key: "amount", direction: "desc" });
    expect(asc.map((r) => r.id)).toEqual(["c", "d", "a", "b"]);
    expect(desc.map((r) => r.id)).toEqual(["a", "d", "c", "b"]);
  });

  it("is stable — equal keys keep input order", () => {
    const sorted = sortRows(rows, { key: "status", direction: "asc" });
    const pending = sorted.filter((r) => r.status === "pending");
    expect(pending.map((r) => r.id)).toEqual(["a", "c"]);
  });

  it("does not mutate the input", () => {
    const before = rows.map((r) => r.id);
    sortRows(rows, { key: "amount", direction: "desc" });
    expect(rows.map((r) => r.id)).toEqual(before);
  });

  it("returns a copy when unsorted", () => {
    const result = sortRows(rows, null);
    expect(result).toEqual(rows);
    expect(result).not.toBe(rows);
  });
});

describe("filterRows", () => {
  it("matches case-insensitively on a substring", () => {
    expect(
      filterRows(rows, [{ key: "status", query: "PEND" }]).map((r) => r.id),
    ).toEqual(["a", "c"]);
  });

  it("ANDs multiple filters", () => {
    expect(
      filterRows(rows, [
        { key: "status", query: "pending" },
        { key: "id", query: "c" },
      ]).map((r) => r.id),
    ).toEqual(["c"]);
  });

  it("ignores empty and whitespace-only queries", () => {
    expect(filterRows(rows, [{ key: "status", query: "   " }])).toHaveLength(4);
    expect(filterRows(rows, [])).toHaveLength(4);
  });

  it("excludes rows whose value is null rather than matching them", () => {
    expect(
      filterRows(rows, [{ key: "amount", query: "0" }]).map((r) => r.id),
    ).toEqual(["a", "c", "d"]);
  });
});

describe("pageInfo", () => {
  it("clamps a page past the end instead of stranding the operator", () => {
    expect(pageInfo(10, 99, 25).page).toBe(0);
    expect(pageInfo(100, 99, 25).page).toBe(3);
  });

  it("clamps negative and non-integer input", () => {
    expect(pageInfo(100, -5, 25).page).toBe(0);
    expect(pageInfo(100, 1.7, 25).page).toBe(1);
  });

  it("never allows a page size below 1", () => {
    expect(pageInfo(10, 0, 0).pageSize).toBe(1);
    expect(pageInfo(10, 0, -3).pageSize).toBe(1);
  });

  it("reports a 1-based human range, and 0..0 when empty", () => {
    expect(pageInfo(100, 1, 25)).toMatchObject({ from: 26, to: 50 });
    expect(pageInfo(0, 0, 25)).toMatchObject({ from: 0, to: 0, pageCount: 1 });
    expect(pageInfo(10, 0, 25)).toMatchObject({ from: 1, to: 10 });
  });
});

describe("paginateRows", () => {
  it("slices the clamped page", () => {
    expect(paginateRows(rows, 0, 2).map((r) => r.id)).toEqual(["a", "b"]);
    expect(paginateRows(rows, 1, 2).map((r) => r.id)).toEqual(["c", "d"]);
    expect(paginateRows(rows, 99, 2).map((r) => r.id)).toEqual(["c", "d"]);
  });
});

describe("applyGridState", () => {
  it("filters, then sorts, then paginates", () => {
    const result = applyGridState(rows, {
      ...initialGridState<Row>(2),
      filters: [{ key: "status", query: "pending" }],
      sort: { key: "amount", direction: "asc" },
    });
    expect(result.rows.map((r) => r.id)).toEqual(["c", "a"]);
    expect(result.page).toMatchObject({
      total: 2,
      pageCount: 1,
      from: 1,
      to: 2,
    });
  });

  it("re-clamps the page when a filter shrinks the result set", () => {
    const result = applyGridState(rows, {
      ...initialGridState<Row>(2),
      page: 1,
      filters: [{ key: "id", query: "a" }],
    });
    expect(result.page.page).toBe(0);
    expect(result.rows.map((r) => r.id)).toEqual(["a"]);
  });
});

describe("toggleSort", () => {
  it("cycles unsorted → asc → desc → unsorted", () => {
    let sort = toggleSort<Row>(null, "amount");
    expect(sort).toEqual({ key: "amount", direction: "asc" });
    sort = toggleSort(sort, "amount");
    expect(sort).toEqual({ key: "amount", direction: "desc" });
    expect(toggleSort(sort, "amount")).toBeNull();
  });

  it("switching column restarts at asc", () => {
    expect(
      toggleSort<Row>({ key: "amount", direction: "desc" }, "status"),
    ).toEqual({
      key: "status",
      direction: "asc",
    });
  });
});

describe("windowRows", () => {
  const base = { rowCount: 1000, rowHeightPx: 40, viewportPx: 400 };

  it("mounts only the visible slice plus overscan", () => {
    const w = windowRows({ ...base, scrollTopPx: 4000, overscan: 5 });
    expect(w.startIndex).toBe(95); // 4000/40 = 100, minus 5 overscan
    expect(w.endIndex).toBe(115); // 100 + 10 visible + 5 overscan
    expect(w.offsetPx).toBe(95 * 40);
    expect(w.totalPx).toBe(40000);
  });

  it("never produces a negative start or an end past the row count", () => {
    expect(windowRows({ ...base, scrollTopPx: 0 }).startIndex).toBe(0);
    expect(
      windowRows({ ...base, scrollTopPx: 10 ** 9 }).endIndex,
    ).toBeLessThanOrEqual(1000);
  });

  it("handles an empty grid without dividing by zero", () => {
    expect(windowRows({ ...base, rowCount: 0, scrollTopPx: 0 })).toEqual({
      startIndex: 0,
      endIndex: 0,
      offsetPx: 0,
      totalPx: 0,
    });
  });

  it("treats a zero row height as 1 rather than producing Infinity", () => {
    const w = windowRows({ ...base, rowHeightPx: 0, scrollTopPx: 0 });
    expect(Number.isFinite(w.endIndex)).toBe(true);
    expect(w.totalPx).toBe(1000);
  });

  it("mounts a bounded slice even for admin-scale row counts", () => {
    const w = windowRows({
      rowCount: 250_000,
      rowHeightPx: 40,
      viewportPx: 800,
      scrollTopPx: 5_000_000,
    });
    expect(w.endIndex - w.startIndex).toBeLessThan(40);
  });
});

describe("derived columns (valueGetter equivalent)", () => {
  type Conversion = {
    id: string;
    payout: number;
    fee: number;
    currency: string;
  };

  // Mirrors the shape of conversionGgcEarning / conversionUserEarning in
  // components/withdraw/WithdrawDetail.tsx: computed from the whole row, with
  // NO matching field on the record.
  const ggc = (row: Conversion) => row.payout * 0.3;
  const net = (row: Conversion) => row.payout - row.payout * (row.fee / 100);
  const accessors = { payout_ggc: ggc, payout_user: net };

  const conversions: Conversion[] = [
    { id: "a", payout: 100, fee: 10, currency: "THB" },
    { id: "b", payout: 300, fee: 0, currency: "THB" },
    { id: "c", payout: 200, fee: 50, currency: "THB" },
  ];

  it("resolveValue prefers an accessor and falls back to row[key]", () => {
    expect(resolveValue(conversions[0], "payout_ggc", accessors)).toBe(30);
    expect(resolveValue(conversions[0], "payout", accessors)).toBe(100);
    expect(resolveValue(conversions[0], "missing", accessors)).toBeUndefined();
  });

  it("sorts by the DERIVED value, not the absent field", () => {
    const sorted = sortRows(
      conversions,
      { key: "payout_user" as keyof Conversion & string, direction: "asc" },
      accessors,
    );
    // net: a=90, b=300, c=100  → a, c, b
    expect(sorted.map((r) => r.id)).toEqual(["a", "c", "b"]);
  });

  it("without accessors the same column reads undefined and cannot order", () => {
    const sorted = sortRows(conversions, {
      key: "payout_user" as keyof Conversion & string,
      direction: "asc",
    });
    // Every value missing → input order preserved. This is the silent failure
    // the accessors exist to prevent.
    expect(sorted.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("filters on the derived value", () => {
    const filtered = filterRows(
      conversions,
      [{ key: "payout_ggc" as keyof Conversion & string, query: "90" }],
      accessors,
    );
    expect(filtered.map((r) => r.id)).toEqual(["b"]); // 300 * 0.3 = 90
  });

  it("applyGridState threads accessors through filter and sort", () => {
    const result = applyGridState(conversions, {
      ...initialGridState<Conversion>(10),
      sort: {
        key: "payout_ggc" as keyof Conversion & string,
        direction: "desc",
      },
      accessors,
    });
    // ggc: a=30, b=90, c=60 → b, c, a
    expect(result.rows.map((r) => r.id)).toEqual(["b", "c", "a"]);
  });
});
