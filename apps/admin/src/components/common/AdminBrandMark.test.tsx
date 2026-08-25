// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import AdminBrandMark, { GO_BW_DARK_SRC, GO_BW_SRC } from "./AdminBrandMark";

afterEach(cleanup);

describe("AdminBrandMark", () => {
  it("given default chrome > then serves the 1024 PNG pair, not next/image", () => {
    const { container } = render(<AdminBrandMark />);
    const imgs = container.querySelectorAll("img");
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toHaveAttribute("src", GO_BW_SRC);
    expect(imgs[1]).toHaveAttribute("src", GO_BW_DARK_SRC);
    for (const img of imgs) {
      expect(img.getAttribute("src")).not.toMatch(/_next\/image/);
      expect(img.className).not.toMatch(/invert/);
      expect(img).toHaveAttribute("width", "128");
      expect(img).toHaveAttribute("height", "128");
      expect((img as HTMLImageElement).style.height).toBe("");
      expect(img.getAttribute("class")).toMatch(/(^|\s)h-8(\s|$)/);
      expect(img.getAttribute("class")).toMatch(/(^|\s)w-8(\s|$)/);
    }
    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("given compact > then the GO square stays sized and Admin is screen-reader only", () => {
    render(<AdminBrandMark compact />);
    expect(screen.queryByText(/^Admin$/)).toBeNull();
    expect(screen.getByText("GoGoCash Admin")).toHaveClass("sr-only");
  });

  it("given markAlt on the sign-in mark > then the wrapper is the named image", () => {
    render(
      <AdminBrandMark
        showLabel={false}
        markAlt="GoGoCash"
        markClassName="h-12 w-12 sm:h-14 sm:w-14"
      />,
    );
    const logo = screen.getByRole("img", { name: "GoGoCash" });
    expect(logo.querySelector("img")?.getAttribute("class")).toMatch(
      /(^|\s)h-12(\s|$)/,
    );
  });
});
