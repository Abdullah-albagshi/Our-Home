import { describe, expect, it } from "vitest";
import { isTodoFor, reminderBadgeCount } from "./badge-count";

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

describe("reminderBadgeCount, everything else", () => {
  it("adds warranties, documents, pantry and urgent groceries", () => {
    const n = reminderBadgeCount(
      {
        todos: [],
        bills: [],
        maintenance: [],
        warranties: [{ end_date: "2026-12-20" }, { end_date: "2027-03-01" }, { end_date: "2026-12-01" }],
        documents: [{ expiry_date: "2026-12-24" }, { expiry_date: "2026-12-01" }, { expiry_date: null }, { expiry_date: "2027-06-01" }],
        pantry: [
          { expires_on: "2026-12-18", quantity: 1 },
          { expires_on: "2026-12-18", quantity: 0 },
          { expires_on: "2026-12-30", quantity: null },
        ],
        groceries: [
          { checked: false, priority: 2 },
          { checked: true, priority: 2 },
          { checked: false, priority: 1 },
        ],
      },
      "me",
      today,
    );
    expect(n).toBe(1 + 2 + 1 + 1);
  });
});

describe("isTodoFor", () => {
  it("keeps personal to-dos to their owner", () => {
    const mine = { assignee: null, is_private: true, created_by: "me" };
    expect(isTodoFor(mine, "me")).toBe(true);
    expect(isTodoFor(mine, "wife")).toBe(false);
    expect(isTodoFor({ ...mine, created_by: null }, "me")).toBe(false);
  });
  it("sends shared to-dos to their assignee or everyone", () => {
    expect(isTodoFor({ assignee: null }, "wife")).toBe(true);
    expect(isTodoFor({ assignee: "me", is_private: false, created_by: "wife" }, "me")).toBe(true);
    expect(isTodoFor({ assignee: "me" }, "wife")).toBe(false);
  });
});
