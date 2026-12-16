import { describe, expect, it } from "vitest";
import { addDays, budgetLevel, dueStatus, monthlyCost, monthlyTotals, nextBillDue, nextMaintenanceDue, summarizeMonth } from "./schedule";
import { todayISO } from "./dates";

describe("schedule", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("moves bill due dates by cycle", () => {
    expect(nextBillDue("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextBillDue("2026-01-15", "quarterly")).toBe("2026-04-15");
    expect(nextBillDue("2026-01-15", "yearly")).toBe("2027-01-15");
    expect(nextBillDue("2026-01-15", "weekly")).toBe("2026-01-22");
    expect(nextBillDue("2026-01-15", "once")).toBeNull();
  });

  it("schedules maintenance from the day it was done", () => {
    expect(nextMaintenanceDue("2026-12-17", 3, "month")).toBe("2027-03-17");
    expect(nextMaintenanceDue("2026-12-17", 2, "week")).toBe("2026-12-31");
    expect(nextMaintenanceDue("2026-12-17", 1, "year")).toBe("2027-12-17");
  });

  it("labels due dates", () => {
    const today = todayISO();
    expect(dueStatus(today)).toBe("today");
    expect(dueStatus(addDays(today, -1))).toBe("overdue");
    expect(dueStatus(addDays(today, 5))).toBe("soon");
    expect(dueStatus(addDays(today, 30))).toBe("later");
  });

  it("converts bills to a monthly cost", () => {
    expect(monthlyCost(120, "yearly")).toBe(10);
    expect(monthlyCost(90, "quarterly")).toBe(30);
    expect(monthlyCost(null, "monthly")).toBe(0);
  });

  it("summarizes a month by category and store", () => {
    const rows = [
      { amount: 100, date: "2026-12-01", category: "Groceries", store: "Panda" },
      { amount: 50.5, date: "2026-12-10", category: "Groceries", store: "Danube" },
      { amount: 30, date: "2026-12-11", category: null, store: "Panda" },
      { amount: 999, date: "2026-11-30", category: "Groceries", store: "Panda" },
    ];
    const s = summarizeMonth(rows, "2026-12");
    expect(s.total).toBe(180.5);
    expect(s.count).toBe(3);
    expect(s.byCategory).toEqual([
      { key: "Groceries", total: 150.5 },
      { key: "", total: 30 },
    ]);
    expect(s.byStore[0]).toEqual({ key: "Panda", total: 130 });
    expect(monthlyTotals(rows, 2, "2026-12-15")).toEqual([
      { key: "2026-11", total: 999 },
      { key: "2026-12", total: 180.5 },
    ]);
  });

  it("grades budgets", () => {
    expect(budgetLevel(50, 100)).toBe("ok");
    expect(budgetLevel(85, 100)).toBe("warn");
    expect(budgetLevel(101, 100)).toBe("over");
  });
});
