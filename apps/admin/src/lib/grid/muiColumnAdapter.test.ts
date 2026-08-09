import { describe, expect, it, vi } from "vitest";

import {
  conversionGgcEarning,
  conversionUserEarning,
} from "@/lib/conversionFormat";
import { applyGridState, initialGridState, resolveValue } from "./gridCore";
import {
  fromMuiColumns,
  type MuiLikeCellParams,
  type MuiLikeColumn,
} from "./muiColumnAdapter";

type ConversionRow = Record<string, unknown>;

/**
 * Mirrors the real column definitions in
 * components/withdraw/WithdrawDetail.tsx, including that neither `payout_ggc`
 * nor `payout_user` exists on the record.
 */
const withdrawColumns: MuiLikeColumn<ConversionRow>[] = [
  { field: "offer_name", headerName: "Offer", width: 200 },
  { field: "payout", headerName: "Payout", width: 120 },
  {
    field: "payout_ggc",
    headerName: "GGC Earning",
    width: 130,
    sortable: false,
    valueGetter: (_value, row) => conversionGgcEarning(row),
    renderCell: (params) =>
      `${Number(params.value ?? 0).toFixed(2)} ${String(params.row.currency)}`,
  },
  {
    field: "payout_user",
    headerName: "User Earning",
    width: 130,
    sortable: false,
    valueGetter: (_value, row) => conversionUserEarning(row),
    renderCell: (params) =>
      `${Number(params.value ?? 0).toFixed(2)} ${String(params.row.currency)}`,
  },
];

const rows: ConversionRow[] = [
  { offer_name: "Shop A", payout: 100, systemFeePct: 10, currency: "THB" },
  {
    offer_name: "Extra cashback",
    payout: 300,
    systemFeePct: 25,
    currency: "THB",
  },
  { offer_name: "Shop C", payout: 200, systemFeePct: 50, currency: "THB" },
  { offer_name: "Shop D", payout: 0, systemFeePct: 10, currency: "THB" },
];

describe("fromMuiColumns", () => {
  it("registers accessors ONLY for valueGetter columns", () => {
    const { accessors } = fromMuiColumns(withdrawColumns);
    expect(Object.keys(accessors).sort()).toEqual([
      "payout_ggc",
      "payout_user",
    ]);
  });

  it("maps header, width, and MUI's sortable-unless-false default", () => {
    const { columns } = fromMuiColumns(withdrawColumns);
    expect(columns[0]).toMatchObject({
      key: "offer_name",
      header: "Offer",
      sortable: true,
      width: "200px",
    });
    expect(columns[2]).toMatchObject({ key: "payout_ggc", sortable: false });
  });

  it("falls back to the field name when headerName is absent", () => {
    const { columns } = fromMuiColumns<ConversionRow>([{ field: "status" }]);
    expect(columns[0].header).toBe("status");
  });

  it("passes the valueGetter OUTPUT to renderCell, not row[field]", () => {
    const renderCell = vi.fn(
      (_params: MuiLikeCellParams<ConversionRow>) => "cell",
    );
    const { columns } = fromMuiColumns<ConversionRow>([
      {
        field: "payout_ggc",
        valueGetter: (_value, row) => conversionGgcEarning(row),
        renderCell,
      },
    ]);
    columns[0].render?.(rows[0]);

    // row.payout_ggc is undefined; the derived value is 100 * 0.3.
    expect(renderCell).toHaveBeenCalledWith(
      expect.objectContaining({ value: conversionGgcEarning(rows[0]) }),
    );
    expect(renderCell.mock.calls[0]?.[0].value).not.toBeUndefined();
  });

  it("renders exactly what the MUI column would render", () => {
    const { columns } = fromMuiColumns(withdrawColumns);
    const ggc = columns[2];
    const user = columns[3];

    for (const row of rows) {
      const expectedGgc = `${conversionGgcEarning(row).toFixed(2)} ${row.currency}`;
      const expectedUser = `${conversionUserEarning(row).toFixed(2)} ${row.currency}`;
      expect(ggc.render?.(row)).toBe(expectedGgc);
      expect(user.render?.(row)).toBe(expectedUser);
    }
  });

  it("honours the Extra cashback exemption through the adapter", () => {
    const { accessors } = fromMuiColumns(withdrawColumns);
    const extra = rows[1];
    // No fee is deducted for manually-added extra cashback.
    expect(resolveValue(extra, "payout_user", accessors)).toBe(300);
    expect(resolveValue(extra, "payout_user", accessors)).toBe(
      conversionUserEarning(extra),
    );
  });

  it("returns 0 rather than NaN for a zero payout", () => {
    const { accessors } = fromMuiColumns(withdrawColumns);
    expect(resolveValue(rows[3], "payout_ggc", accessors)).toBe(0);
    expect(resolveValue(rows[3], "payout_user", accessors)).toBe(0);
  });

  it("sorts a derived column correctly once the accessors are threaded", () => {
    const { accessors } = fromMuiColumns(withdrawColumns);
    const result = applyGridState(rows, {
      ...initialGridState<ConversionRow>(10),
      sort: { key: "payout_user", direction: "asc" },
      accessors,
    });
    // user earning: ShopA=90, Extra=300, ShopC=100, ShopD=0
    expect(result.rows.map((r) => r.offer_name)).toEqual([
      "Shop D",
      "Shop A",
      "Shop C",
      "Extra cashback",
    ]);
  });

  it("leaves a plain column reading row[field]", () => {
    const { accessors, columns } = fromMuiColumns(withdrawColumns);
    expect(accessors.payout).toBeUndefined();
    expect(resolveValue(rows[0], "payout", accessors)).toBe(100);
    expect(columns[1].render).toBeUndefined();
  });
});
