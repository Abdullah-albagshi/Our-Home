import { describe, expect, it } from "vitest";
import { groupByMonth, presetRange } from "./history";
import { buildMoneyMonth, monthWeeks } from "./money-calendar";
import { monthEnd, monthKey, monthLabel, monthStart } from "./month";
import { buildReport } from "./report";
import { monthlyTotals, summarizeMonth } from "./schedule";

describe("spending months", () => {
  it("is the calendar month by default", () => {
    expect([monthKey("2026-12-01"), monthStart("2026-12"), monthEnd("2026-12")]).toEqual(["2026-12", "2026-12-01", "2026-12-31"]);
    expect(monthLabel("2026-12", 1, "en")).toBe("December 2026");
  });
  it("starts on the salary day", () => {
    expect(monthKey("2026-12-26", 27)).toBe("2026-11");
    expect(monthKey("2026-12-27", 27)).toBe("2026-12");
    expect(monthKey("2027-01-10", 27)).toBe("2026-12");
    expect([monthStart("2026-12", 27), monthEnd("2026-12", 27)]).toEqual(["2026-12-27", "2027-01-26"]);
    expect(monthLabel("2026-12", 27, "en")).toBe("27 Dec – 26 Jan 2027");
  });
  it("uses the last day of shorter months, with every day in exactly one month", () => {
    expect([monthStart("2027-02", 31), monthEnd("2027-01", 31), monthEnd("2027-02", 31)]).toEqual(["2027-02-28", "2027-02-27", "2027-03-30"]);
    for (const start of [1, 15, 28, 29, 30, 31])
      for (let i = 0; i < 800; i++) {
        const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
        const k = monthKey(d, start);
        expect(d >= monthStart(k, start) && d <= monthEnd(k, start), `${d} from ${start}`).toBe(true);
      }
  });
});

describe("totals from a salary day", () => {
  const spend = (date: string, amount: number) => ({ id: date, title: "x", amount, date, category: null, store: null, by: null });
  const rows = [spend("2026-12-20", 1), spend("2026-12-21", 10), spend("2027-01-20", 100), spend("2027-01-21", 1000)];
  it("agrees across the summary, the report, the trend, history and the calendar", () => {
    expect(summarizeMonth(rows, "2026-12", 21).total).toBe(110);
    const r = buildReport(rows, "2026-12", [], "2026-12-25", 21);
    expect([r.total, r.prevTotal, r.days]).toEqual([110, 1, 5]);
    expect(buildReport(rows, "2026-12", [], "2027-02-01", 21).days).toBe(31);
    expect(monthlyTotals(rows, 2, "2026-12-25", 21).map((m) => m.total)).toEqual([1, 110]);
    expect(groupByMonth(rows, (x) => x.date, (x) => x.amount, 21).map((g) => g.total)).toEqual([1000, 110, 1]);
    expect(presetRange("thisMonth", "2026-12-25", undefined, 21)).toEqual({ from: "2026-12-21", to: "2027-01-20" });
    expect(presetRange("last3Months", "2026-12-25", undefined, 21)).toEqual({ from: "2026-10-21", to: "2027-01-20" });
    const purchases = rows.map((x) => ({ ...x, purchased_on: x.date, source: "manual" }));
    const bill = { id: "b", name: "Netflix", provider: null, category: null, amount: 45, cycle: "monthly" as const, next_due: "2027-01-05", active: true };
    expect(buildMoneyMonth([bill], purchases, "2026-12", "2026-12-25", 21)).toMatchObject({ spent: 110, due: 45, overdue: [] });
  });
  it("lays the calendar out from the start day", () => {
    const weeks = monthWeeks("2026-12", 21); // 21 December 2026 is a Monday
    expect(weeks[0].slice(0, 2)).toEqual([null, "2026-12-21"]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.flat().filter(Boolean).at(-1)).toBe("2027-01-20");
  });
});
