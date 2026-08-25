// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getSubscriptionStats: vi.fn(),
  getSubscriptionPlans: vi.fn(),
  getSubscriptions: vi.fn(),
  deleteSubscriptionPlan: vi.fn(),
  postSubscriptionPlan: vi.fn(),
  putSubscriptionPlan: vi.fn(),
}));

vi.mock("@/lib/api/adminModulesApi", () => api);
vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

import SubscriptionManagement from "./SubscriptionManagement";

/**
 * The plan editor's commit action.
 *
 * This screen used to offer TWO buttons, "Save" and "Publish", wired to the
 * identical mutation with the identical disabled condition. They had been
 * byte-identical since the admin app was first imported, so nothing was ever
 * lost — "Publish" was scaffolding that was never finished.
 *
 * It was removed rather than wired, because there is no publish concept to wire
 * it to: `adminModulesApi` has no publish endpoint, `SubscriptionPlan` has no
 * publish flag, and `MembershipManagement` — the sibling screen with the same
 * job — offers a single save. A plan is made live by setting its `status` to
 * `active` in the select directly above the buttons, which is explicit and
 * already worked.
 *
 * Leaving both was the actively harmful option on a billing screen: an operator
 * could press "Publish" on a plan whose status still read `draft`, be told it
 * saved, and reasonably believe it was live.
 */
function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <SubscriptionManagement />
    </QueryClientProvider>,
  );
}

const PLAN = {
  id: "plan-1",
  name: "Monthly",
  billingCycle: "monthly" as const,
  price: 149,
  trialDays: 0,
  gracePeriodDays: 0,
  features: {},
  status: "draft" as const,
  subscriberCount: 0,
};

async function openPlanEditor() {
  const user = userEvent.setup();
  renderScreen();
  await user.click(await screen.findByRole("button", { name: /create plan/i }));
  return user;
}

beforeEach(() => {
  api.getSubscriptionStats.mockResolvedValue({
    totalSubscriptions: 0,
    activeSubscriptions: 0,
    cancelledSubscriptions: 0,
    activePlanValue: 0,
  });
  api.getSubscriptionPlans.mockResolvedValue([PLAN]);
  api.getSubscriptions.mockResolvedValue({
    data: [],
    page: 1,
    totalPages: 1,
    total: 0,
    limit: 10,
  });
  api.postSubscriptionPlan.mockResolvedValue({});
  api.putSubscriptionPlan.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/**
 * Targeted by placeholder, not by label: the shared `Input` in
 * `components/form/input/InputField.tsx` declares an explicit prop allowlist
 * with no `aria-label`, so a label passed to it is silently dropped. The name
 * field therefore has no accessible name. Out of scope here — fixing it means
 * changing a component used across the admin — but worth naming rather than
 * papering over.
 */
describe("the plan editor's commit action", () => {
  it("given the editor is open > then exactly one commit action is offered", async () => {
    await openPlanEditor();

    const commits = screen.queryAllByRole("button", {
      name: /^(save|publish)$/i,
    });
    expect(commits).toHaveLength(1);
    expect(commits[0]).toHaveAccessibleName(/save/i);
  });

  /**
   * The specific trap this replaces: a second button labelled "Publish" that
   * neither published nor differed from Save.
   */
  it("given the editor is open > then no Publish button is offered", async () => {
    await openPlanEditor();

    expect(
      screen.queryByRole("button", { name: /publish/i }),
    ).not.toBeInTheDocument();
  });

  /**
   * Making a plan live is the status select's job, and this is the assertion
   * that keeps it honest: the value chosen there is the value that reaches the
   * API.
   */
  it("given status is set to active > then that status is what gets saved", async () => {
    const user = await openPlanEditor();

    await user.type(screen.getByPlaceholderText("Name"), "Yearly");
    await user.selectOptions(screen.getByLabelText("Plan status"), "active");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(api.postSubscriptionPlan).toHaveBeenCalled());
    expect(api.postSubscriptionPlan.mock.calls[0][0]).toMatchObject({
      status: "active",
    });
  });

  it("given status is left at draft > then the plan is not saved as active", async () => {
    const user = await openPlanEditor();

    await user.type(screen.getByPlaceholderText("Name"), "Yearly");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(api.postSubscriptionPlan).toHaveBeenCalled());
    expect(api.postSubscriptionPlan.mock.calls[0][0]).toMatchObject({
      status: "draft",
    });
  });
});
