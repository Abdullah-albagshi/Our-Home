import { describe, expect, it } from "vitest";
import { groupByMonth, inRange, presetRange } from "./history";

describe("presetRange", () => {
  const today = "2026-03-15";
  it("covers whole calendar months", () => {
    expect(presetRange("thisMonth", today)).toEqual({ from: "2026-03-01", to: "2026-03-31" });
    expect(presetRange("lastMonth", today)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(presetRange("last3Months", today)).toEqual({ from: "2026-01-01", to: "2026-03-31" });
    expect(presetRange("thisYear", today)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
  it("crosses the year boundary", () => {
    expect(presetRange("lastMonth", "2027-01-10")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetRange("last3Months", "2027-01-10")).toEqual({ from: "2026-11-01", to: "2027-01-31" });
  });
  it("leaves all and custom open", () => {
    expect(presetRange("all", today)).toEqual({ from: null, to: null });
    expect(presetRange("custom", today, { from: "2026-01-05", to: null })).toEqual({ from: "2026-01-05", to: null });
  });
});

describe("inRange", () => {
  it("is inclusive and ignores open ends", () => {
    expect(inRange("2026-03-01", { from: "2026-03-01", to: "2026-03-31" })).toBe(true);
    expect(inRange("2026-04-01", { from: "2026-03-01", to: "2026-03-31" })).toBe(false);
    expect(inRange("2020-01-01", { from: null, to: "2026-03-31" })).toBe(true);
  });
});

describe("groupByMonth", () => {
  it("groups newest month first with subtotals", () => {
    const items = [
      { d: "2026-02-03", a: 5 },
      { d: "2026-03-10", a: 10 },
      { d: "2026-02-20", a: 2.5 },
    ];
    const groups = groupByMonth(items, (i) => i.d, (i) => i.a);
    expect(groups.map((g) => [g.month, g.items.length, g.total])).toEqual([
      ["2026-03", 1, 10],
      ["2026-02", 2, 7.5],
    ]);
  });
});
