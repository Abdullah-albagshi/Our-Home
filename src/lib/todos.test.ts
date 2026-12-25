import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { messages } from "./push/messages";
import { sortTodos, type Todo } from "./todo-sort";

const todo = (p: Partial<Todo>): Todo => ({
  id: p.id ?? "x", household_id: "h", title: p.id ?? "x", notes: null, due_date: null, assignee: null,
  priority: 1, remind_offsets: [0], done: false, done_by: null, done_at: null, created_by: null, created_at: "2026-12-01T00:00:00Z", is_private: false, ...p,
});

describe("sortTodos", () => {
  it("puts urgent first, then dated to-dos (soonest first), then newest, whenever last", () => {
    const list = [
      todo({ id: "undated-low", priority: 0 }),
      todo({ id: "undated-high", priority: 2 }),
      todo({ id: "later", due_date: "2026-12-20" }),
      todo({ id: "soon", due_date: "2026-12-17" }),
      todo({ id: "undated-new", created_at: "2026-12-10T00:00:00Z" }),
    ];
    expect(sortTodos(list).map((t) => t.id)).toEqual(["undated-high", "soon", "later", "undated-new", "undated-low"]);
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("push messages", () => {
  it("summarises long grocery lists in both languages", () => {
    const names = ["Milk", "Eggs", "Bread", "Rice", "Tea", "Sugar"];
    expect(messages.groceryAdded("en", "Sara", names).body).toBe("Milk, Eggs, Bread, Rice and 2 more");
    expect(messages.groceryAdded("ar", "سارة", names).body).toBe("Milk، Eggs، Bread، Rice و2 أخرى");
  });
  it("words warranty reminders by days left", () => {
    expect(messages.warrantyEnding("en", "TV", 30).body).toBe("TV's warranty ends in 30 days");
    expect(messages.warrantyEnding("en", "TV", 1).body).toBe("TV's warranty ends tomorrow");
  });
});
