// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { VirtualTable, type Column } from "./VirtualTable";

type Row = { id: string; amount: number | null; status: string };

const columns: Column<Row>[] = [
  { key: "id", header: "ID" },
  { key: "amount", header: "Amount", sortable: true },
  { key: "status", header: "Status", sortable: true },
];

const rows: Row[] = [
  { id: "a", amount: 300, status: "pending" },
  { id: "b", amount: null, status: "approved" },
  { id: "c", amount: 100, status: "pending" },
  { id: "d", amount: 200, status: "rejected" },
];

const bodyIds = () =>
  Array.from(document.querySelectorAll("tbody tr"))
    .map((tr) => tr.querySelector("td")?.textContent ?? "")
    .filter((text) => text !== "");

function setup(
  props: Partial<React.ComponentProps<typeof VirtualTable<Row>>> = {},
) {
  return render(
    <VirtualTable<Row>
      rows={rows}
      columns={columns}
      rowKey={(row) => row.id}
      {...props}
    />,
  );
}

// This workspace does not auto-cleanup between tests; without this, a prior
// render's DOM stays in document.body and getByText finds duplicates.
afterEach(cleanup);

describe("VirtualTable", () => {
  it("renders every column header", () => {
    setup();
    for (const header of ["ID", "Amount", "Status"]) {
      expect(screen.getByText(header)).toBeTruthy();
    }
  });

  it("renders a nullish cell as an em dash rather than 'null'", () => {
    setup();
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText("null")).toBeNull();
  });

  it("sorts on header click and exposes aria-sort for screen readers", () => {
    setup();
    const amountHeader = screen.getByRole("columnheader", { name: /Amount/ });
    expect(amountHeader.getAttribute("aria-sort")).toBe("none");

    fireEvent.click(within(amountHeader).getByRole("button"));
    expect(amountHeader.getAttribute("aria-sort")).toBe("ascending");
    expect(bodyIds()).toEqual(["c", "d", "a", "b"]);

    fireEvent.click(within(amountHeader).getByRole("button"));
    expect(amountHeader.getAttribute("aria-sort")).toBe("descending");
  });

  it("does not make a non-sortable column clickable", () => {
    setup();
    const idHeader = screen.getByRole("columnheader", { name: "ID" });
    expect(within(idHeader).queryByRole("button")).toBeNull();
    expect(idHeader.getAttribute("aria-sort")).toBeNull();
  });

  it("paginates and disables the edges", () => {
    setup({ pageSize: 2 });
    expect(bodyIds()).toEqual(["a", "b"]);
    expect(screen.getByText("1–2 of 4")).toBeTruthy();

    const previous = screen.getByRole("button", { name: "Previous" });
    const next = screen.getByRole("button", { name: "Next" });
    expect((previous as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(next);
    expect(bodyIds()).toEqual(["c", "d"]);
    expect(screen.getByText("3–4 of 4")).toBeTruthy();
    expect((next as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows an empty message instead of a blank body", () => {
    render(
      <VirtualTable<Row>
        rows={[]}
        columns={columns}
        rowKey={(row) => row.id}
        emptyMessage="No withdrawals."
      />,
    );
    expect(screen.getByText("No withdrawals.")).toBeTruthy();
    expect(screen.getByText("0 rows")).toBeTruthy();
  });

  it("mounts only a window of rows when virtualised", () => {
    const many: Row[] = Array.from({ length: 500 }, (_, index) => ({
      id: `row-${index}`,
      amount: index,
      status: "pending",
    }));
    render(
      <VirtualTable<Row>
        rows={many}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={500}
        rowHeightPx={40}
        viewportPx={400}
      />,
    );
    // 10 visible + 5 overscan either side, far short of 500.
    expect(bodyIds().length).toBeLessThan(30);
    expect(bodyIds()[0]).toBe("row-0");
  });

  it("renders every row on the page when not virtualised", () => {
    setup({ pageSize: 4 });
    expect(bodyIds()).toEqual(["a", "b", "c", "d"]);
  });

  it("uses the caller's rowKey so reordering does not remount by index", () => {
    const { container } = setup();
    const firstBefore = container.querySelector("tbody tr");
    const amountHeader = screen.getByRole("columnheader", { name: /Amount/ });
    fireEvent.click(within(amountHeader).getByRole("button"));
    const firstAfter = container.querySelector("tbody tr");
    // Rows reordered, so the first <tr> is a different element instance.
    expect(firstBefore).not.toBe(firstAfter);
    expect(bodyIds()[0]).toBe("c");
  });
});
