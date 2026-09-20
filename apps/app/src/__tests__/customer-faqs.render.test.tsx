import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("expo-localization", () => ({
  getLocales: () => [{ languageTag: "en-US", languageCode: "en" }],
}));

const localSearchParamsMock = vi.fn<() => Record<string, string | undefined>>(
  () => ({}),
);
const useWindowDimensionsMock = vi.fn(() => ({
  fontScale: 1,
  height: 900,
  scale: 1,
  width: 1280,
}));

vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();
  return {
    ...actual,
    useWindowDimensions: () => useWindowDimensionsMock(),
  };
});

vi.mock("expo-router", () => ({
  Link: ({ children }: { children?: ReactNode }) => createElement("a", {}, children),
  useLocalSearchParams: () => localSearchParamsMock(),
  usePathname: () => "/faqs",
  useRouter: () => ({
    back: vi.fn(),
    canGoBack: () => false,
    push: vi.fn(),
    replace: vi.fn(),
    setParams: vi.fn(),
  }),
}));

import { ToastProvider } from "@mobile/components/Toast";
import { CustomerFaqsScreen } from "@mobile/screens/CustomerFaqsScreen";

function renderFaqsScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(ToastProvider, null, createElement(CustomerFaqsScreen)),
    ),
  );
}

describe("CustomerFaqsScreen section anchors (rail submenu targets)", () => {
  beforeEach(() => {
    localSearchParamsMock.mockReturnValue({});
  });

  it("renders one anchor per FAQ group", () => {
    renderFaqsScreen();
    expect(screen.getByTestId("faq-group-cashback")).toBeTruthy();
    expect(screen.getByTestId("faq-group-referral")).toBeTruthy();
    expect(screen.getByTestId("faq-group-membership")).toBeTruthy();
  });

  it("accepts a section param without throwing", () => {
    localSearchParamsMock.mockReturnValue({ section: "referral" });
    expect(() => renderFaqsScreen()).not.toThrow();
    expect(screen.getByTestId("faq-group-referral")).toBeTruthy();
  });

  it("ignores an unknown section and renders the page top", () => {
    localSearchParamsMock.mockReturnValue({ section: "nope" });
    expect(() => renderFaqsScreen()).not.toThrow();
    expect(screen.getByTestId("faq-group-cashback")).toBeTruthy();
  });

  it("renders the FAQs rail accordion with one sub-item per group", () => {
    localSearchParamsMock.mockReturnValue({});
    renderFaqsScreen();
    // Each sub-label appears twice: the page group heading and the rail
    // sub-item — the same submenu pattern as the Profile accordion.
    // "Cashback FAQs" is rail-only (the page heading is the longer sentence).
    expect(screen.getByText("Cashback FAQs")).toBeTruthy();
    expect(screen.getAllByText("Refer Friends FAQs")).toHaveLength(2);
    expect(screen.getAllByText("Billing & membership FAQ")).toHaveLength(2);
  });
});
