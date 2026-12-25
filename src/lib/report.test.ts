import { describe, expect, it } from "vitest";
import { shiftMonth } from "./month";
import { buildReport, type ReportRow } from "./report";

const row = (over: Partial<ReportRow>): ReportRow => ({
  id: Math.random().toString(36),
  title: "x",
  amount: 10,
  date: "2026-12-05",
  category: null,
  store: null,
  by: null,
  ...over,
});

describe("shiftMonth", () => {
  it("crosses years", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
});

describe("buildReport", () => {
  const rows = [
    row({ amount: 100, category: "Groceries", store: "Panda", by: "a" }),
    row({ amount: 50, category: "مقاضي", store: "Danube", by: "b" }),
    row({ amount: 30, category: "Fuel", by: "a" }),
    row({ amount: 200, date: "2026-11-10", category: "Groceries", store: "Panda" }),
    row({ amount: 40, date: "2026-11-11", category: "Food" }),
    row({ amount: 999, date: "2026-10-01" }),
  ];

  it("totals this month and last month", () => {
    const r = buildReport(rows, "2026-12", [], "2026-12-17");
    expect(r.total).toBe(180);
    expect(r.prevTotal).toBe(240);
    expect(r.change).toBe(-25);
    expect(r.count).toBe(3);
    expect(r.days).toBe(17);
    expect(r.perDay).toBeCloseTo(10.59, 2);
  });

  it("merges Arabic and English category names and keeps last month's", () => {
    const r = buildReport(rows, "2026-12", [], "2026-12-17");
    expect(r.byCategory.map((g) => [g.key, g.total, g.prev])).toEqual([
      ["Groceries", 150, 200],
      ["Fuel", 30, 0],
      ["Food", 0, 40],
    ]);
  });

  it("attaches budgets, including ones with no spending", () => {
    const r = buildReport(rows, "2026-12", [
      { category: null, monthly_amount: 3000 },
      { category: "مقاضي", monthly_amount: 1200 },
      { category: "Car", monthly_amount: 300 },
    ]);
    expect(r.budget).toBe(3000);
    expect(r.byCategory.find((g) => g.key === "Groceries")?.budget).toBe(1200);
    expect(r.byCategory.find((g) => g.key === "Car")).toEqual({ key: "Car", total: 0, prev: 0, budget: 300 });
  });

  it("groups stores and people, and lists the biggest purchases", () => {
    const r = buildReport(rows, "2026-12", [], "2026-12-17");
    expect(r.byStore.map((g) => [g.key, g.total, g.prev])).toEqual([
      ["Panda", 100, 200],
      ["Danube", 50, 0],
    ]);
    expect(r.byPerson.map((g) => [g.key, g.total])).toEqual([
      ["a", 130],
      ["b", 50],
    ]);
    expect(r.top.map((x) => x.amount)).toEqual([100, 50, 30]);
  });

  it("uses the whole month for past months", () => {
    expect(buildReport(rows, "2026-11", [], "2026-12-17").days).toBe(30);
  });
});
