import type React from "react";

import type { Column } from "@/components/grid/VirtualTable";
import { resolveValue, type ValueAccessors } from "./gridCore";

/**
 * Adapts MUI X Data Grid column definitions to the headless grid.
 *
 * The subtlety this exists for: MUI passes `params.value` to `renderCell` as
 * the **valueGetter OUTPUT**, not `row[field]`. The withdraw grid relies on
 * that — `payout_ggc` and `payout_user` have no matching field on the record at
 * all, and their renderCell formats `params.value` into a currency string. An
 * adapter that handed `row[field]` to renderCell would render "0.00 THB" for
 * every row while looking entirely correct.
 *
 * Constrained to `Record<string, unknown>` rows because derived column keys are
 * not keys of the record type by construction.
 */

export type MuiLikeCellParams<T> = {
  /** valueGetter output when present, otherwise row[field]. */
  value: unknown;
  row: T;
  field: string;
};

export type MuiLikeColumn<T> = {
  field: string;
  headerName?: string;
  sortable?: boolean;
  width?: number;
  valueGetter?: (value: unknown, row: T) => unknown;
  renderCell?: (params: MuiLikeCellParams<T>) => React.ReactNode;
};

export type AdaptedColumns<T> = {
  columns: Column<T>[];
  /** Only populated for columns that declare a valueGetter. */
  accessors: ValueAccessors<T>;
};

export function fromMuiColumns<T extends Record<string, unknown>>(
  columns: readonly MuiLikeColumn<T>[],
): AdaptedColumns<T> {
  const accessors: Record<string, (row: T) => unknown> = {};

  for (const column of columns) {
    const getter = column.valueGetter;
    if (getter) {
      accessors[column.field] = (row: T) => getter(row[column.field], row);
    }
  }

  const adapted = columns.map<Column<T>>((column) => {
    const renderCell = column.renderCell;
    return {
      key: column.field,
      header: column.headerName ?? column.field,
      // MUI treats sortable as true unless explicitly false.
      sortable: column.sortable !== false,
      ...(column.width ? { width: `${column.width}px` } : {}),
      ...(renderCell
        ? {
            render: (row: T) =>
              renderCell({
                value: resolveValue(row, column.field, accessors),
                row,
                field: column.field,
              }),
          }
        : {}),
    };
  });

  return { columns: adapted, accessors };
}
