import type { QuestStatus } from "@/lib/questStatus";

/**
 * What the campaign editor should say about a quest's schedule, if anything.
 *
 * The rule is not "is this start date in the past" — it is "can the operator
 * still act on what I am about to tell them". Those diverge the moment a quest
 * exists:
 *
 * - Creating, with a start that is not in the future: the date is a field they
 *   can still change, so naming the GGQ August 2026 trap is worth an amber box.
 *   A quest created after its own start instant is born already-running and
 *   locks its own setup on the spot.
 * - Editing a quest that is already running: the window locked when it opened.
 *   "Choose a later start" is advice that cannot be taken, so it says what is
 *   true instead.
 * - Editing a quest that has ended: nothing about its schedule is actionable.
 *   The derived status badge already reads Closed. A second box demanding an
 *   impossible change is how an operator learns to skip every amber box on the
 *   page, including the ones that matter.
 */
export type QuestScheduleAdvisory = {
  tone: "success" | "warning";
  title: string;
  body: string;
};

export function questScheduleAdvisory(input: {
  status: QuestStatus;
  creatingNew: boolean;
}): QuestScheduleAdvisory | null {
  if (input.status === "scheduled") {
    return {
      tone: "success",
      title: "Starts in the future — everything stays editable.",
      body: "Prizes and tasks can be changed freely until the start time. After that the campaign window locks, because entrants have already joined under it.",
    };
  }

  if (input.creatingNew) {
    return {
      tone: "warning",
      title: "This start time is not in the future.",
      body: "A quest that begins already-running locks its own campaign window immediately. Choose a later start.",
    };
  }

  if (input.status === "open") {
    return {
      tone: "warning",
      title: "This quest is already running.",
      body: "The campaign window is locked. Changing a prize now asks you to confirm first, because entrants are already competing for it.",
    };
  }

  return null;
}
