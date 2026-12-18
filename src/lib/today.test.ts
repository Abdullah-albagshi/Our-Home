import { describe, expect, it } from "vitest";
import { reminderBadgeCount } from "./badge-count";
import { buildToday, type TodayInputs } from "./today";

const today = "2026-12-18";
const base = { household_id: "h", created_by: null, created_at: "2026-12-01", remind_offsets: [] };

const data = {
  todos: [
    { ...base, id: "t1", title: "Call plumber", notes: null, due_date: "2026-12-16", assignee: null, priority: 1, done: false, done_by: null, done_at: null },
    { ...base, id: "t2", title: "Pay school", notes: null, due_date: "2026-12-18", assignee: "me", priority: 2, done: false, done_by: null, done_at: null },
    { ...base, id: "t3", title: "Hers", notes: null, due_date: "2026-12-18", assignee: "wife", priority: 1, done: false, done_by: null, done_at: null },
    { ...base, id: "t4", title: "Later", notes: null, due_date: "2026-12-25", assignee: null, priority: 1, done: false, done_by: null, done_at: null },
  ],
  bills: [
    { ...base, id: "b1", name: "STC", provider: null, category: null, amount: 230, cycle: "monthly", next_due: "2026-12-18", last_paid: null, notes: null, active: true },
    { ...base, id: "b2", name: "Old", provider: null, category: null, amount: 10, cycle: "monthly", next_due: "2026-12-01", last_paid: null, notes: null, active: false },
  ],
  maintenance: [{ ...base, id: "m1", title: "AC filter", area: null, every_count: 3, every_unit: "month", last_done: null, next_due: "2026-12-10", notes: null }],
  warranties: [
    { ...base, id: "w1", purchase_id: null, product: "Fridge", brand: null, serial_number: null, start_date: "2024-12-21", duration_months: 24, end_date: "2026-12-21", provider: null, notes: null },
    { ...base, id: "w2", purchase_id: null, product: "TV", brand: null, serial_number: null, start_date: "2025-01-01", duration_months: 24, end_date: "2027-01-01", provider: null, notes: null },
  ],
  documents: [
    { id: "d1", title: "Passport", expiry_date: "2026-12-05" },
    { id: "d2", title: "Iqama", expiry_date: null },
  ],
  pantry: [
    { ...base, id: "p1", name: "Laban", quantity: 1, unit: null, location: "fridge", expires_on: "2026-12-19", notes: null },
    { ...base, id: "p2", name: "Used up", quantity: 0, unit: null, location: "fridge", expires_on: "2026-12-19", notes: null },
  ],
  groceries: [
    { id: "g1", name: "حليب", checked: false, priority: 2, archived_at: null },
    { id: "g2", name: "Bread", checked: false, priority: 1, archived_at: null },
    { id: "g3", name: "Eggs", checked: true, priority: 2, archived_at: null },
  ],
  unreadChat: 2,
} as unknown as TodayInputs;

describe("buildToday", () => {
  const s = buildToday(data, "me", today);

  it("lists what is due, oldest first, for this person", () => {
    expect(s.due.map((i) => i.id)).toEqual(["m1", "t1", "t2", "b1"]);
    expect(s.due.find((i) => i.id === "t2")?.urgent).toBe(true);
    expect(s.due.find((i) => i.id === "b1")?.amount).toBe(230);
  });

  it("lists what is expiring", () => {
    expect(s.expiring.map((i) => [i.id, i.days])).toEqual([
      ["d1", -13],
      ["p1", 1],
      ["w1", 3],
    ]);
  });

  it("names urgent groceries and adds unread chat", () => {
    expect(s.urgentGroceries).toEqual(["حليب"]);
    expect(s.unreadChat).toBe(2);
  });

  it("totals the same as the app icon badge", () => {
    expect(s.total).toBe(reminderBadgeCount(data as never, "me", today) + 2);
  });

  it("is empty with no data", () => {
    expect(buildToday({}, "me", today).total).toBe(0);
  });
});
