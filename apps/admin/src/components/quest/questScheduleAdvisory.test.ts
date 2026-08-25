import { describe, expect, it } from "vitest";

import { questScheduleAdvisory } from "./questScheduleAdvisory";

describe("questScheduleAdvisory", () => {
  it("given a new quest starting in the future > then it confirms everything stays editable", () => {
    const advisory = questScheduleAdvisory({
      status: "scheduled",
      creatingNew: true,
    });

    expect(advisory?.tone).toBe("success");
    expect(advisory?.title).toMatch(/starts in the future/i);
  });

  it("given a new quest starting in the past > then it says to choose a later start", () => {
    const advisory = questScheduleAdvisory({
      status: "open",
      creatingNew: true,
    });

    expect(advisory?.tone).toBe("warning");
    expect(advisory?.body).toMatch(/choose a later start/i);
  });

  /**
   * The GGQ August 2026 guard. A quest created after its own start instant is
   * born already-running, so the warning has to name that while the operator
   * can still move the date.
   */
  it("given a new quest whose window has already closed > then it still says to choose a later start", () => {
    const advisory = questScheduleAdvisory({
      status: "close",
      creatingNew: true,
    });

    expect(advisory?.body).toMatch(/choose a later start/i);
  });

  it("given an existing quest not yet started > then it confirms everything stays editable", () => {
    const advisory = questScheduleAdvisory({
      status: "scheduled",
      creatingNew: false,
    });

    expect(advisory?.tone).toBe("success");
    expect(advisory?.title).toMatch(/starts in the future/i);
  });

  /**
   * "Choose a later start" is advice a running quest cannot take — its window
   * locked the moment it opened. Saying so instead keeps the amber box worth
   * reading.
   */
  it("given an existing quest already running > then it reports the locked window rather than a later start", () => {
    const advisory = questScheduleAdvisory({
      status: "open",
      creatingNew: false,
    });

    expect(advisory?.tone).toBe("warning");
    expect(advisory?.title).toMatch(/already running/i);
    expect(advisory?.body).not.toMatch(/choose a later start/i);
  });

  /**
   * Nothing about the schedule of a finished campaign is actionable. An amber
   * box demanding a change that cannot be made is the fastest way to teach an
   * operator to ignore every amber box on the page.
   */
  it("given an existing quest that has ended > then no schedule advice is offered", () => {
    expect(
      questScheduleAdvisory({ status: "close", creatingNew: false }),
    ).toBeNull();
  });
});
