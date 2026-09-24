// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Modal } from "./index";

afterEach(cleanup);

describe("Modal native dialog", () => {
  it("given a centred open modal > then it is a <dialog> opened with showModal", () => {
    render(
      <Modal isOpen onClose={() => {}}>
        <p>Review this payout</p>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog).toHaveAttribute("role", "dialog");
    expect(dialog).toHaveAttribute("closedby", "any");
    expect((dialog as HTMLDialogElement).open).toBe(true);
  });

  it("given a backdrop click without closedBy support > then calls onClose", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        <p>Review this payout</p>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue({
      top: 100,
      left: 100,
      width: 200,
      height: 200,
      bottom: 300,
      right: 300,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    });

    fireEvent.click(dialog, { clientX: 10, clientY: 10 });
    expect(onClose).toHaveBeenCalled();
  });

  it("given labelledBy > then the dialog is named by that heading", () => {
    render(
      <Modal isOpen onClose={() => {}} labelledBy="payout-title">
        <h2 id="payout-title">Review payout</h2>
      </Modal>,
    );

    expect(
      screen.getByRole("dialog", { name: "Review payout" }),
    ).toBeInTheDocument();
  });

  /*
   * The card is centred by `m-auto` alone. Fixed mx/my gutters beside it
   * override the auto inline margins and pin the card to the left, so the
   * viewport gutter is carried by the width instead.
   */
  it("given a centred modal > then m-auto centres it and the width carries the gutter", () => {
    render(
      <Modal isOpen onClose={() => {}}>
        <p>Review this payout</p>
      </Modal>,
    );

    const classes = screen.getByRole("dialog").classList;
    expect(classes).toContain("m-auto");
    expect(classes).toContain("w-[calc(100%-2rem)]");
    for (const gutter of ["mx-4", "my-4", "sm:mx-6", "sm:my-6"]) {
      expect(classes).not.toContain(gutter);
    }
  });

  /*
   * An open modal <dialog> is `position: fixed` by the UA stylesheet. A
   * `relative` class replaced that with `absolute` in the top layer, so the
   * dialog was centred on the DOCUMENT: opened from a scrolled page it sat
   * shifted up by the scroll offset, or the page jumped to the top to bring
   * the focused close button into view.
   */
  it("given a centred modal > then it keeps the dialog's own fixed positioning", () => {
    render(
      <Modal isOpen onClose={() => {}}>
        <p>Review this payout</p>
      </Modal>,
    );

    const classes = screen.getByRole("dialog").classList;
    for (const position of ["relative", "absolute", "static", "sticky"]) {
      expect(classes).not.toContain(position);
    }
  });

  /*
   * Closing through dialog.close() is what makes the browser hand focus back
   * to the control that opened the dialog. Unmounting the open dialog from
   * onClose directly left keyboard focus on <body>; Escape was unaffected
   * because the browser closes the dialog itself.
   */
  it("given the close button > then it closes the dialog natively and calls onClose once", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        <p>Review this payout</p>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog") as HTMLDialogElement;
    const close = vi.spyOn(dialog, "close");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(close).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  /*
   * Callers pass a plain `max-w-md` / `max-w-lg` / `max-w-sm`. A default of
   * `sm:max-w-2xl` never conflicted with them in tailwind-merge (a different
   * variant is a different class group) and, sorting later in the stylesheet,
   * beat them all at 640px and up, so every such modal rendered 672px wide.
   * The default must share the caller's variant to be replaced.
   */
  it.each(["max-w-md p-6", "max-w-sm p-6", "max-w-lg p-6"])(
    "given a caller width %s > then it replaces the default cap and keeps the gutter",
    (className) => {
      render(
        <Modal isOpen onClose={() => {}} className={className}>
          <p>Review this payout</p>
        </Modal>,
      );

      const classes = [...screen.getByRole("dialog").classList];
      const caps = classes.filter((c) => /(^|:)max-w-/.test(c));
      expect(caps).toEqual([className.split(" ")[0]]);
      expect(classes).toContain("w-[calc(100%-2rem)]");
    },
  );

  it("given a content-area panel > then it stays a non-modal overlay", () => {
    render(
      <Modal isOpen onClose={() => {}} fillsContentArea>
        <p>Editor</p>
      </Modal>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.tagName).not.toBe("DIALOG");
  });
});
