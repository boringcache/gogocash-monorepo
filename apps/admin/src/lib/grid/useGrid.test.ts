// @vitest-environment happy-dom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useGrid } from "./useGrid";

type Row = { id: string; amount: number | null; status: string };

const rows: Row[] = [
  { id: "a", amount: 300, status: "pending" },
  { id: "b", amount: null, status: "approved" },
  { id: "c", amount: 100, status: "pending" },
  { id: "d", amount: 200, status: "rejected" },
];

const ids = (result: { rows: Row[] }) => result.rows.map((r) => r.id);

describe("useGrid", () => {
  it("starts unsorted, unfiltered, on page 0", () => {
    const { result } = renderHook(() => useGrid(rows));
    expect(ids(result.current)).toEqual(["a", "b", "c", "d"]);
    expect(result.current.sort).toBeNull();
    expect(result.current.page).toMatchObject({ page: 0, total: 4 });
  });

  it("cycles a column through asc → desc → unsorted", () => {
    const { result } = renderHook(() => useGrid(rows));

    act(() => result.current.onSortColumn("amount"));
    expect(result.current.sort).toEqual({ key: "amount", direction: "asc" });
    expect(ids(result.current)).toEqual(["c", "d", "a", "b"]);

    act(() => result.current.onSortColumn("amount"));
    expect(result.current.sort).toEqual({ key: "amount", direction: "desc" });
    expect(ids(result.current)).toEqual(["a", "d", "c", "b"]);

    act(() => result.current.onSortColumn("amount"));
    expect(result.current.sort).toBeNull();
    expect(ids(result.current)).toEqual(["a", "b", "c", "d"]);
  });

  it("returns to page 0 when the sort changes", () => {
    const { result } = renderHook(() => useGrid(rows, { pageSize: 2 }));
    act(() => result.current.onPageChange(1));
    expect(result.current.page.page).toBe(1);

    act(() => result.current.onSortColumn("amount"));
    expect(result.current.page.page).toBe(0);
  });

  it("filters, and replaces rather than stacks a filter on the same column", () => {
    const { result } = renderHook(() => useGrid(rows));

    act(() => result.current.onFilterColumn("status", "pending"));
    expect(ids(result.current)).toEqual(["a", "c"]);
    expect(result.current.filters).toHaveLength(1);

    act(() => result.current.onFilterColumn("status", "approved"));
    expect(ids(result.current)).toEqual(["b"]);
    expect(result.current.filters).toHaveLength(1);
  });

  it("clears a filter when the query is emptied", () => {
    const { result } = renderHook(() => useGrid(rows));
    act(() => result.current.onFilterColumn("status", "pending"));
    act(() => result.current.onFilterColumn("status", "   "));
    expect(result.current.filters).toHaveLength(0);
    expect(ids(result.current)).toHaveLength(4);
  });

  it("ANDs filters across different columns", () => {
    const { result } = renderHook(() => useGrid(rows));
    act(() => result.current.onFilterColumn("status", "pending"));
    act(() => result.current.onFilterColumn("id", "c"));
    expect(ids(result.current)).toEqual(["c"]);
  });

  it("clears every filter at once", () => {
    const { result } = renderHook(() => useGrid(rows));
    act(() => result.current.onFilterColumn("status", "pending"));
    act(() => result.current.onFilterColumn("id", "c"));
    act(() => result.current.onClearFilters());
    expect(result.current.filters).toHaveLength(0);
    expect(ids(result.current)).toHaveLength(4);
  });

  it("never strands the operator on a page a filter just emptied", () => {
    const { result } = renderHook(() => useGrid(rows, { pageSize: 2 }));
    act(() => result.current.onPageChange(1));
    expect(ids(result.current)).toEqual(["c", "d"]);

    act(() => result.current.onFilterColumn("id", "a"));
    expect(result.current.page.page).toBe(0);
    expect(ids(result.current)).toEqual(["a"]);
  });

  it("resets to page 0 when the page size changes", () => {
    const { result } = renderHook(() => useGrid(rows, { pageSize: 2 }));
    act(() => result.current.onPageChange(1));
    act(() => result.current.onPageSizeChange(4));
    expect(result.current.page).toMatchObject({ page: 0, pageSize: 4 });
    expect(ids(result.current)).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps sort and filters when the row data is replaced", () => {
    const { result, rerender } = renderHook(({ data }) => useGrid(data), {
      initialProps: { data: rows },
    });
    act(() => result.current.onSortColumn("amount"));

    rerender({
      data: [
        { id: "x", amount: 50, status: "pending" },
        { id: "y", amount: 10, status: "pending" },
      ],
    });
    expect(result.current.sort).toEqual({ key: "amount", direction: "asc" });
    expect(ids(result.current)).toEqual(["y", "x"]);
  });
});
