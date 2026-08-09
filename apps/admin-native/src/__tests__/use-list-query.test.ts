// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type ListFetcher, useListQuery } from "@admin/lists/useListQuery";

type Row = { id: string };

const rows = (...ids: string[]): Row[] => ids.map((id) => ({ id }));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => vi.useRealTimers());

describe("initial load", () => {
  it("fetches page 0 with an empty search", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: rows("a"), total: 1 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(fetcher).toHaveBeenCalledWith({ page: 0, pageSize: 20, search: "" });
    expect(result.current.rows).toEqual(rows("a"));
    expect(result.current.total).toBe(1);
  });
});

describe("search", () => {
  it("debounces input into the queried value", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: [], total: 0 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 20 }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    fetcher.mockClear();

    act(() => result.current.setSearchInput("ab"));
    // The input updates immediately; the query does not.
    expect(result.current.searchInput).toBe("ab");
    expect(result.current.search).toBe("");

    await waitFor(() => expect(result.current.search).toBe("ab"));
    await waitFor(() =>
      expect(fetcher).toHaveBeenCalledWith({
        page: 0,
        pageSize: 20,
        search: "ab",
      }),
    );
  });

  it("trims the queried value", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: [], total: 0 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );
    act(() => result.current.setSearchInput("  spaced  "));
    await waitFor(() => expect(result.current.search).toBe("spaced"));
  });

  it("returns to page 0 so a new search cannot land on a stale offset", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: rows("a"), total: 100 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.nextPage());
    await waitFor(() => expect(result.current.page).toBe(1));

    act(() => result.current.setSearchInput("x"));
    expect(result.current.page).toBe(0);
  });
});

describe("out-of-order replies", () => {
  it("discards a stale reply that resolves after a newer one", async () => {
    const first = deferred<{ rows: Row[]; total: number }>();
    const second = deferred<{ rows: Row[]; total: number }>();
    const fetcher = vi
      .fn<ListFetcher<Row>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );

    // Second request supersedes the first.
    act(() => result.current.setSearchInput("newer"));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));

    // Newer resolves first, then the older reply arrives late.
    await act(async () => {
      second.resolve({ rows: rows("newer"), total: 1 });
      await Promise.resolve();
      first.resolve({ rows: rows("stale"), total: 999 });
      await Promise.resolve();
    });

    // The late reply for a query the operator already replaced must not win.
    await waitFor(() => expect(result.current.rows).toEqual(rows("newer")));
    expect(result.current.total).toBe(1);
  });
});

describe("errors", () => {
  it("keeps the previous rows on screen", async () => {
    const fetcher = vi
      .fn<ListFetcher<Row>>()
      .mockResolvedValueOnce({ rows: rows("a", "b"), total: 2 })
      .mockRejectedValueOnce(new Error("network down"));

    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.rows).toHaveLength(2));

    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.error).toBe("network down"));

    // Blanking the table would read as "there is no data", which is a very
    // different claim from "this did not load".
    expect(result.current.rows).toHaveLength(2);
  });

  it("clears the error on a later success", async () => {
    const fetcher = vi
      .fn<ListFetcher<Row>>()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ rows: rows("a"), total: 1 });

    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.error).toBe("boom"));

    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});

describe("paging", () => {
  it("computes boundaries from total and pageSize", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: rows("a"), total: 45 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { pageSize: 20, debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasPreviousPage).toBe(false);
    expect(result.current.hasNextPage).toBe(true);

    act(() => result.current.nextPage());
    act(() => result.current.nextPage());
    await waitFor(() => expect(result.current.page).toBe(2));
    // 45 rows / 20 = pages 0,1,2 — page 2 is the last.
    expect(result.current.hasNextPage).toBe(false);
  });

  it("cannot page past either end", async () => {
    const fetcher = vi.fn().mockResolvedValue({ rows: rows("a"), total: 5 });
    const { result } = renderHook(() =>
      useListQuery<Row>(fetcher, { pageSize: 20, debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.previousPage());
    expect(result.current.page).toBe(0);
    act(() => result.current.nextPage());
    expect(result.current.page).toBe(0);
  });
});
