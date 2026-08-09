/**
 * Shared list behaviour for admin table screens: debounced search, paging, and
 * a request-ordering guard.
 *
 * Headless on purpose. Every remaining read-only screen (activity, users,
 * mycashback, admin-users, partners…) needs exactly this, and putting it behind
 * a hook means the React Native screens stay presentational — the same reason
 * `lib/grid/gridCore` in apps/admin has no DOM coupling.
 *
 * The ordering guard is the part that is easy to omit and expensive to debug.
 * Type "abc" quickly and three requests are in flight; they can resolve out of
 * order, so the reply for "a" can land after the reply for "abc" and leave the
 * table showing results for a query the operator has already replaced. Each run
 * carries a sequence number and a stale reply is discarded.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_SEARCH_DEBOUNCE_MS = 300;

export type ListQueryArgs = { page: number; pageSize: number; search: string };

export type ListQueryState<T> = {
  rows: readonly T[];
  total: number;
  page: number;
  pageSize: number;
  /** Raw input value — bind this to the text field, not `search`. */
  searchInput: string;
  /** Debounced value actually sent to the server. */
  search: string;
  isLoading: boolean;
  error: string | null;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type UseListQuery<T> = ListQueryState<T> & {
  setSearchInput(value: string): void;
  nextPage(): void;
  previousPage(): void;
  refetch(): void;
};

export type ListFetcher<T> = (
  args: ListQueryArgs,
) => Promise<{ rows: readonly T[]; total: number }>;

type Options = {
  pageSize?: number;
  debounceMs?: number;
};

export function useListQuery<T>(
  fetcher: ListFetcher<T>,
  options: Options = {},
): UseListQuery<T> {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
  const debounceMs = options.debounceMs ?? DEFAULT_SEARCH_DEBOUNCE_MS;

  const [searchInput, setSearchInputState] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<readonly T[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Monotonic run id. Only the newest run may commit.
  const runRef = useRef(0);

  // Debounce the input into the value we actually query with.
  useEffect(() => {
    const handle = setTimeout(() => setSearch(searchInput.trim()), debounceMs);
    return () => clearTimeout(handle);
  }, [searchInput, debounceMs]);

  useEffect(() => {
    const run = ++runRef.current;
    setIsLoading(true);
    void (async () => {
      try {
        const result = await fetcher({ page, pageSize, search });
        // Discard a reply the operator has already moved past.
        if (run !== runRef.current) return;
        setRows(result.rows);
        setTotal(result.total);
        setError(null);
      } catch (caught) {
        if (run !== runRef.current) return;
        // Keep the previous rows on screen. Blanking the table on a transient
        // failure reads to an operator as "there is no data", which is a
        // different and much more alarming statement than "this did not load".
        setError(caught instanceof Error ? caught.message : "Could not load.");
      } finally {
        if (run === runRef.current) setIsLoading(false);
      }
    })();
    // fetcher is expected to be stable (useCallback at the call site); listing
    // it would re-run on every render for an inline lambda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search, reloadToken]);

  const setSearchInput = useCallback((value: string) => {
    setSearchInputState(value);
    // A new search invalidates the offset: staying on page 4 of the previous
    // result set shows an operator rows that have nothing to do with what they
    // just typed, or an empty page that looks like "no matches".
    setPage(0);
  }, []);

  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  const hasNextPage = page < lastPage;
  const hasPreviousPage = page > 0;

  const nextPage = useCallback(() => {
    setPage((current) => (current < lastPage ? current + 1 : current));
  }, [lastPage]);

  const previousPage = useCallback(() => {
    setPage((current) => (current > 0 ? current - 1 : current));
  }, []);

  const refetch = useCallback(() => setReloadToken((n) => n + 1), []);

  return useMemo(
    () => ({
      rows,
      total,
      page,
      pageSize,
      searchInput,
      search,
      isLoading,
      error,
      hasNextPage,
      hasPreviousPage,
      setSearchInput,
      nextPage,
      previousPage,
      refetch,
    }),
    [
      rows,
      total,
      page,
      pageSize,
      searchInput,
      search,
      isLoading,
      error,
      hasNextPage,
      hasPreviousPage,
      setSearchInput,
      nextPage,
      previousPage,
      refetch,
    ],
  );
}
