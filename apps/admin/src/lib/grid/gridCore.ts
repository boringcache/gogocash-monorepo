/**
 * Headless data-grid core — Phase 1 of the Expo migration.
 *
 * MUI X Data Grid is DOM-only and has no React Native equivalent at parity. It
 * is used in exactly two files (components/withdraw/WithdrawDetail.tsx and
 * WithdrawDetailLazyGrids.tsx), both money-path screens.
 *
 * The hard part of replacing it is not rendering rows — it is sorting,
 * filtering, pagination and windowing over admin-scale data. That logic is
 * platform-agnostic: nothing here touches the DOM, React, or React Native, so
 * the same module backs a `<table>` today and a `FlatList` after the migration.
 * Only the ~50-line presentational shell has to be rewritten per platform.
 *
 * Deliberately NOT included: virtualised rendering itself. Measuring row height
 * and mounting a window is platform-specific, and this module gives that shell
 * the exact slice to draw via `windowRows()`.
 */

export type SortDirection = "asc" | "desc";

export type SortSpec<T> = {
  key: keyof T & string;
  direction: SortDirection;
};

export type FilterSpec<T> = {
  key: keyof T & string;
  /** Case-insensitive substring match against the stringified cell value. */
  query: string;
};

/**
 * Resolves a column's cell value.
 *
 * Cell value is NOT always `row[key]`. The withdraw grid computes GGC and user
 * earnings from the whole row (MUI calls this `valueGetter`), and those columns
 * have no matching field on the record at all. Sorting or filtering such a
 * column against `row[key]` reads undefined and silently orders every row as
 * "missing" — on a screen where the number decides a payout.
 *
 * Defaults to `row[key]` when no accessor is registered.
 */
export type ValueAccessors<T> = Readonly<Record<string, (row: T) => unknown>>;

export function resolveValue<T>(
  row: T,
  key: string,
  accessors?: ValueAccessors<T>,
): unknown {
  const accessor = accessors?.[key];
  if (accessor) return accessor(row);
  return (row as Record<string, unknown>)[key];
}

export type GridState<T> = {
  sort: SortSpec<T> | null;
  filters: readonly FilterSpec<T>[];
  page: number;
  pageSize: number;
  /** Derived-column readers. Omit for plain `row[key]` columns. */
  accessors?: ValueAccessors<T>;
};

export const DEFAULT_PAGE_SIZE = 25;

export function initialGridState<T>(
  pageSize: number = DEFAULT_PAGE_SIZE,
): GridState<T> {
  return { sort: null, filters: [], page: 0, pageSize };
}

/**
 * Comparison used for every column.
 *
 * Numbers compare numerically, dates chronologically, everything else by
 * locale-aware string order. Null and undefined always sort LAST regardless of
 * direction — a missing value is not "smaller", and flipping a column should
 * never march empty cells to the top of a withdrawal queue.
 */
export function compareValues(a: unknown, b: unknown): number {
  const aMissing = a === null || a === undefined || a === "";
  const bMissing = b === null || b === undefined || b === "";
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;

  if (typeof a === "number" && typeof b === "number") {
    if (Number.isNaN(a) && Number.isNaN(b)) return 0;
    if (Number.isNaN(a)) return 1;
    if (Number.isNaN(b)) return -1;
    return a - b;
  }

  if (typeof a === "boolean" && typeof b === "boolean") {
    return a === b ? 0 : a ? -1 : 1;
  }

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }

  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

/** Stable sort. Equal rows keep their input order, so paging cannot reshuffle. */
export function sortRows<T>(
  rows: readonly T[],
  sort: SortSpec<T> | null,
  accessors?: ValueAccessors<T>,
): T[] {
  if (!sort) return [...rows];
  const factor = sort.direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const a = resolveValue(left.row, sort.key, accessors);
      const b = resolveValue(right.row, sort.key, accessors);
      const result = compareValues(a, b);
      // Missing values stay last in BOTH directions, so they are not negated.
      const aMissing = isMissing(a);
      const bMissing = isMissing(b);
      if (aMissing !== bMissing) return result;
      return result * factor || left.index - right.index;
    })
    .map((entry) => entry.row);
}

function isMissing(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

/** Every filter must match (AND). An empty or whitespace-only query is ignored. */
export function filterRows<T>(
  rows: readonly T[],
  filters: readonly FilterSpec<T>[],
  accessors?: ValueAccessors<T>,
): T[] {
  const active = filters.filter((filter) => filter.query.trim() !== "");
  if (active.length === 0) return [...rows];
  return rows.filter((row) =>
    active.every((filter) => {
      const value = resolveValue(row, filter.key, accessors);
      if (value === null || value === undefined) return false;
      return String(value)
        .toLowerCase()
        .includes(filter.query.trim().toLowerCase());
    }),
  );
}

export type PageInfo = {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
  from: number;
  to: number;
};

/**
 * Clamp a page against the current row count. Filtering down to fewer rows must
 * never strand the operator on an empty page they cannot navigate away from.
 */
export function pageInfo(
  total: number,
  page: number,
  pageSize: number,
): PageInfo {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(total / size));
  const clamped = Math.min(Math.max(0, Math.floor(page) || 0), pageCount - 1);
  const from = total === 0 ? 0 : clamped * size + 1;
  const to = Math.min(total, (clamped + 1) * size);
  return { page: clamped, pageSize: size, pageCount, total, from, to };
}

export function paginateRows<T>(
  rows: readonly T[],
  page: number,
  pageSize: number,
): T[] {
  const info = pageInfo(rows.length, page, pageSize);
  return rows.slice(
    info.page * info.pageSize,
    info.page * info.pageSize + info.pageSize,
  );
}

export type GridResult<T> = {
  rows: T[];
  page: PageInfo;
};

/** Filter → sort → paginate, in that order. */
export function applyGridState<T>(
  rows: readonly T[],
  state: GridState<T>,
): GridResult<T> {
  const filtered = filterRows(rows, state.filters, state.accessors);
  const sorted = sortRows(filtered, state.sort, state.accessors);
  const page = pageInfo(sorted.length, state.page, state.pageSize);
  return {
    rows: sorted.slice(
      page.page * page.pageSize,
      page.page * page.pageSize + page.pageSize,
    ),
    page,
  };
}

/** Cycle a column: unsorted → asc → desc → unsorted. */
export function toggleSort<T>(
  current: SortSpec<T> | null,
  key: keyof T & string,
): SortSpec<T> | null {
  if (!current || current.key !== key) return { key, direction: "asc" };
  if (current.direction === "asc") return { key, direction: "desc" };
  return null;
}

export type WindowSpec = {
  startIndex: number;
  endIndex: number;
  offsetPx: number;
  totalPx: number;
};

/**
 * Rows to mount for a scroll offset, with `overscan` extra rows either side.
 *
 * Platform-agnostic on purpose: the caller supplies scroll offset and viewport
 * height, whether that comes from a DOM scroll event or a FlatList
 * onScroll. This is the piece that lets one grid serve both.
 */
export function windowRows(options: {
  rowCount: number;
  rowHeightPx: number;
  scrollTopPx: number;
  viewportPx: number;
  overscan?: number;
}): WindowSpec {
  const rowHeight = Math.max(1, options.rowHeightPx);
  const overscan = Math.max(0, options.overscan ?? 5);
  const totalPx = options.rowCount * rowHeight;

  if (options.rowCount === 0) {
    return { startIndex: 0, endIndex: 0, offsetPx: 0, totalPx: 0 };
  }

  const scrollTop = Math.min(Math.max(0, options.scrollTopPx), totalPx);
  const first = Math.floor(scrollTop / rowHeight);
  const visible = Math.ceil(Math.max(0, options.viewportPx) / rowHeight);

  const startIndex = Math.max(0, first - overscan);
  const endIndex = Math.min(options.rowCount, first + visible + overscan);

  return {
    startIndex,
    endIndex,
    offsetPx: startIndex * rowHeight,
    totalPx,
  };
}
