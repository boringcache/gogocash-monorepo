"use client";

/**
 * Web presentational shell over `useGrid` (Phase 1 of the Expo migration).
 *
 * This is the ONLY part of the Data Grid replacement that is platform-specific.
 * All ordering, filtering, pagination and window arithmetic lives in
 * `lib/grid/gridCore`, so the React Native version of this file swaps
 * `<table>` for `FlatList` and `onScroll` for `onScroll` — and inherits every
 * behaviour, including the ones that matter on a withdrawal queue.
 *
 * Virtualisation is opt-in via `rowHeightPx`. Without it every row on the page
 * renders, which is correct for the 25-row default and avoids paying for
 * measurement on small tables.
 */

import React, { useCallback, useRef, useState } from "react";

import { useGrid } from "@/lib/grid/useGrid";
import { windowRows, type ValueAccessors } from "@/lib/grid/gridCore";

export type Column<T> = {
  key: keyof T & string;
  header: string;
  /** Defaults to `String(value)`; nullish renders as an em dash. */
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  width?: string;
};

export type VirtualTableProps<T> = {
  rows: readonly T[];
  columns: readonly Column<T>[];
  /** Stable identity per row. Index is not acceptable — rows reorder. */
  rowKey: (row: T) => string;
  pageSize?: number;
  /** Enables virtualisation. Omit to render every row on the page. */
  rowHeightPx?: number;
  viewportPx?: number;
  emptyMessage?: string;
  caption?: string;
  /** Derived-column readers, e.g. from `fromMuiColumns()`. */
  accessors?: ValueAccessors<T>;
};

function defaultCell<T>(row: T, key: keyof T & string): React.ReactNode {
  const value = row[key];
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export function VirtualTable<T>({
  rows,
  columns,
  rowKey,
  pageSize,
  rowHeightPx,
  viewportPx = 480,
  emptyMessage = "No rows to show.",
  caption,
  accessors,
}: VirtualTableProps<T>) {
  const grid = useGrid(rows, {
    ...(pageSize ? { pageSize } : {}),
    ...(accessors ? { accessors } : {}),
  });
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const virtualised = typeof rowHeightPx === "number" && rowHeightPx > 0;
  const window = virtualised
    ? windowRows({
        rowCount: grid.rows.length,
        rowHeightPx,
        scrollTopPx: scrollTop,
        viewportPx,
      })
    : null;

  const visible = window
    ? grid.rows.slice(window.startIndex, window.endIndex)
    : grid.rows;

  const onScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (!virtualised) return;
      setScrollTop(event.currentTarget.scrollTop);
    },
    [virtualised],
  );

  const ariaSortFor = (key: keyof T & string) => {
    if (grid.sort?.key !== key) return "none" as const;
    return grid.sort.direction === "asc"
      ? ("ascending" as const)
      : ("descending" as const);
  };

  return (
    <div className="w-full">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        style={
          virtualised ? { maxHeight: viewportPx, overflowY: "auto" } : undefined
        }
        className="rounded-lg border border-gray-200 dark:border-gray-700"
      >
        <table className="w-full text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    column.sortable ? ariaSortFor(column.key) : undefined
                  }
                  style={column.width ? { width: column.width } : undefined}
                  className="px-3 py-2 font-medium text-gray-700 dark:text-gray-200"
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => grid.onSortColumn(column.key)}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      {column.header}
                      <span aria-hidden="true">
                        {grid.sort?.key === column.key
                          ? grid.sort.direction === "asc"
                            ? "▲"
                            : "▼"
                          : ""}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {window && window.startIndex > 0 ? (
              <tr aria-hidden="true">
                <td
                  colSpan={columns.length}
                  style={{ height: window.offsetPx }}
                />
              </tr>
            ) : null}

            {visible.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-6 text-center text-gray-500 dark:text-gray-400"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr
                  key={rowKey(row)}
                  style={virtualised ? { height: rowHeightPx } : undefined}
                  className="border-t border-gray-100 dark:border-gray-800"
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className="px-3 py-2 text-gray-800 dark:text-gray-100"
                    >
                      {column.render
                        ? column.render(row)
                        : defaultCell(row, column.key)}
                    </td>
                  ))}
                </tr>
              ))
            )}

            {window && window.endIndex < grid.rows.length ? (
              <tr aria-hidden="true">
                <td
                  colSpan={columns.length}
                  style={{
                    height:
                      window.totalPx - window.endIndex * (rowHeightPx ?? 0),
                  }}
                />
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex items-center justify-between text-sm text-gray-600 dark:text-gray-300">
        <span>
          {grid.page.total === 0
            ? "0 rows"
            : `${grid.page.from}–${grid.page.to} of ${grid.page.total}`}
        </span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => grid.onPageChange(grid.page.page - 1)}
            disabled={grid.page.page === 0}
            className="rounded border px-2 py-1 disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {grid.page.page + 1} of {grid.page.pageCount}
          </span>
          <button
            type="button"
            onClick={() => grid.onPageChange(grid.page.page + 1)}
            disabled={grid.page.page >= grid.page.pageCount - 1}
            className="rounded border px-2 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </span>
      </div>
    </div>
  );
}
