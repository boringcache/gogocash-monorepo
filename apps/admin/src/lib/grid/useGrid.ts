"use client";

/**
 * React binding for the headless grid core (Phase 1 of the Expo migration).
 *
 * Deliberately thin: every decision lives in `gridCore`, which has no platform
 * coupling. This file contributes only React state plumbing, so the React
 * Native binding after the migration is a near-copy — and any behaviour change
 * has exactly one place to happen, not two.
 */

import { useCallback, useMemo, useState } from "react";

import {
  DEFAULT_PAGE_SIZE,
  type FilterSpec,
  type GridResult,
  type GridState,
  type SortSpec,
  type ValueAccessors,
  applyGridState,
  initialGridState,
  toggleSort,
} from "./gridCore";

export type UseGridResult<T> = GridResult<T> & {
  sort: SortSpec<T> | null;
  filters: readonly FilterSpec<T>[];
  /** Cycle a column: unsorted → asc → desc → unsorted. */
  onSortColumn: (key: keyof T & string) => void;
  /** Set or clear one column's filter. An empty query clears it. */
  onFilterColumn: (key: keyof T & string, query: string) => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

export function useGrid<T>(
  rows: readonly T[],
  options?: { pageSize?: number; accessors?: ValueAccessors<T> },
): UseGridResult<T> {
  const accessors = options?.accessors;
  const [state, setState] = useState<GridState<T>>(() =>
    initialGridState<T>(options?.pageSize ?? DEFAULT_PAGE_SIZE),
  );

  // Accessors are configuration, not state: they come from the column defs and
  // must not be captured in the initial state, or a column set swapped at
  // runtime would keep resolving derived values with the previous readers.
  const stateWithAccessors = useMemo<GridState<T>>(
    () => (accessors ? { ...state, accessors } : state),
    [state, accessors],
  );

  const result = useMemo(
    () => applyGridState(rows, stateWithAccessors),
    [rows, stateWithAccessors],
  );

  const onSortColumn = useCallback((key: keyof T & string) => {
    // Re-sorting returns to the first page. Staying put would leave the
    // operator on page 7 of a set they just reordered, looking at rows that
    // have nothing to do with what they clicked.
    setState((prev) => ({
      ...prev,
      sort: toggleSort(prev.sort, key),
      page: 0,
    }));
  }, []);

  const onFilterColumn = useCallback((key: keyof T & string, query: string) => {
    setState((prev) => {
      const others = prev.filters.filter((filter) => filter.key !== key);
      const next = query.trim() === "" ? others : [...others, { key, query }];
      // Page 0 for the same reason as sorting; applyGridState also re-clamps,
      // so a stale page can never survive a narrowing filter.
      return { ...prev, filters: next, page: 0 };
    });
  }, []);

  const onClearFilters = useCallback(() => {
    setState((prev) => ({ ...prev, filters: [], page: 0 }));
  }, []);

  const onPageChange = useCallback((page: number) => {
    setState((prev) => ({ ...prev, page }));
  }, []);

  const onPageSizeChange = useCallback((pageSize: number) => {
    // Changing page size invalidates the current offset entirely.
    setState((prev) => ({ ...prev, pageSize, page: 0 }));
  }, []);

  return {
    ...result,
    sort: state.sort,
    filters: state.filters,
    onSortColumn,
    onFilterColumn,
    onClearFilters,
    onPageChange,
    onPageSizeChange,
  };
}
