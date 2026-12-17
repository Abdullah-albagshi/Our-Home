import { describe, expect, it } from "vitest";
import { reminderBadgeCount } from "./badge-count";

const today = "2026-12-17";

describe("reminderBadgeCount", () => {
  it("counts what is due today or overdue for this person", () => {
    const n = reminderBadgeCount(
      {
        todos: [
          { done: false, due_date: "2026-12-17", assignee: null },
          { done: false, due_date: "2026-12-10", assignee: "me" },
          { done: false, due_date: "2026-12-17", assignee: "wife" },
          { done: true, due_date: "2026-12-17", assignee: null },
          { done: false, due_date: "2026-12-18", assignee: null },
          { done: false, due_date: null, assignee: null },
        ],
        bills: [
          { active: true, next_due: "2026-12-17" },
          { active: false, next_due: "2026-12-01" },
          { active: true, next_due: "2026-12-20" },
        ],
        maintenance: [{ next_due: "2026-12-01" }, { next_due: "2027-01-01" }],
      },
      "me",
      today,
    );
    expect(n).toBe(4);
  });
  it("is zero with nothing due", () => {
    expect(reminderBadgeCount({ todos: [], bills: [], maintenance: [] }, "me", today)).toBe(0);
  });
});
