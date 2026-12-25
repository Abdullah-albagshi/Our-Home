import { describe, expect, it } from "vitest";
import { brandMark, findBrand } from "./brands";
import { billsRunRate, buildMoneyMonth, heatLevel, monthWeeks, occurrences, type CalendarBill, type CalendarPurchase } from "./money-calendar";

const bill = (over: Partial<CalendarBill>): CalendarBill => ({
  id: "b", name: "Netflix", provider: null, category: "Entertainment", amount: 45, cycle: "monthly", next_due: "2026-12-28", active: true, ...over,
});
const buy = (over: Partial<CalendarPurchase>): CalendarPurchase => ({
  id: "p", title: "Panda", store: null, category: "Groceries", amount: 100, purchased_on: "2026-12-05", source: "manual", ...over,
});

describe("occurrences", () => {
  it("keeps the 31st after a short month", () => {
    expect(occurrences({ next_due: "2027-01-31", cycle: "monthly" }, "2027-02-01", "2027-04-30")).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("repeats weekly, and shows one-off bills once", () => {
    expect(occurrences({ next_due: "2026-12-28", cycle: "weekly" }, "2027-01-01", "2027-01-15")).toEqual(["2027-01-04", "2027-01-11"]);
    expect(occurrences({ next_due: "2026-12-28", cycle: "once" }, "2027-01-01", "2027-12-31")).toEqual([]);
  });
  it("shows nothing before the next due date", () => {
    expect(occurrences({ next_due: "2026-12-28", cycle: "monthly" }, "2026-11-01", "2026-11-30")).toEqual([]);
  });
});

describe("monthWeeks", () => {
  it("starts on Sunday and fills whole weeks", () => {
    const weeks = monthWeeks("2026-12"); // 1 December 2026 is a Tuesday
    expect(weeks[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
});

describe("buildMoneyMonth", () => {
  const today = "2026-12-25";
  it("splits what was spent from what is still due", () => {
    const m = buildMoneyMonth(
      [bill({}), bill({ id: "e", name: "Electricity", amount: null, next_due: "2026-12-30" }), bill({ id: "off", active: false })],
      [buy({}), buy({ id: "s", title: "Spotify", amount: 22, source: "bill", purchased_on: "2026-12-05" }), buy({ id: "old", purchased_on: "2026-11-30" })],
      "2026-12",
      today,
    );
    expect(m).toMatchObject({ spent: 122, due: 45, varies: 1, maxSpent: 122 });
    expect(m.days.get("2026-12-05")!.events.map((e) => e.kind)).toEqual(["paid", "spend"]);
    expect(m.days.get("2026-12-28")!.events[0]).toMatchObject({ kind: "due", payable: true });
  });
  it("carries unpaid bills from earlier months into this month only", () => {
    const late = [bill({ next_due: "2026-11-20" })];
    const now = buildMoneyMonth(late, [], "2026-12", today);
    expect(now.overdue.map((e) => e.date)).toEqual(["2026-11-20"]);
    expect(now.due).toBe(90);
    expect(now.days.get("2026-12-20")!.events[0].payable).toBe(false);
    expect(buildMoneyMonth(late, [], "2027-01", today)).toMatchObject({ overdue: [], due: 45 });
  });
});

it("grades spending days and adds up bills", () => {
  expect([0, 1, 30, 100].map((n) => heatLevel(n, 100))).toEqual([0, 1, 3, 4]);
  expect(billsRunRate([bill({}), bill({ amount: 1200, cycle: "yearly" }), bill({ active: false })])).toEqual({ month: 145, year: 1740 });
});

describe("brands", () => {
  it("recognises names in both languages", () => {
    expect(findBrand("اشتراك نتفليكس")?.key).toBe("netflix");
    expect(findBrand("YouTube Music")?.key).toBe("youtubemusic");
    expect(findBrand("فاتورة الكهرباء")?.key).toBe("electricity");
    expect(findBrand("Family plan", "Spotify")?.key).toBe("spotify");
    expect(findBrand("Current account")).toBeUndefined();
  });
  it("gives anything else a letter and a steady colour", () => {
    expect(brandMark("الحديقة").text).toBe("ح");
    expect(brandMark("Pool")).toEqual(brandMark("Pool"));
  });
});
