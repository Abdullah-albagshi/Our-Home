import { describe, expect, it } from "vitest";
import { daysBetween, normalizeOffsets, offsetLabelKey, remindWindow, shouldRemind } from "./reminders";

describe("normalizeOffsets", () => {
  it("dedupes, drops bad values and sorts largest first", () => {
    expect(normalizeOffsets([7, 30, 7, -1, 1.5, 400, 0])).toEqual([30, 7, 0]);
    expect(normalizeOffsets(null)).toEqual([]);
  });
});

describe("shouldRemind", () => {
  it("reminds only on the chosen days", () => {
    const hits = Array.from({ length: 100 }, (_, d) => d).filter((d) => shouldRemind(d, [30, 7]));
    expect(hits).toEqual([7, 30]);
  });
  it("never reminds after the date or without reminders", () => {
    expect(shouldRemind(-1, [0])).toBe(false);
    expect(shouldRemind(0, [])).toBe(false);
    expect(shouldRemind(0, null)).toBe(false);
  });
});

describe("remindWindow", () => {
  it("is the earliest reminder", () => {
    expect(remindWindow([7, 60, 1])).toBe(60);
    expect(remindWindow([])).toBe(0);
  });
});

describe("daysBetween", () => {
  it("counts whole days", () => {
    expect(daysBetween("2026-12-17", "2027-01-16")).toBe(30);
    expect(daysBetween("2026-12-17", "2026-12-16")).toBe(-1);
  });
});

describe("offsetLabelKey", () => {
  it("names days, weeks and months", () => {
    expect(offsetLabelKey(0).key).toBe("remind.onDay");
    expect(offsetLabelKey(3)).toEqual({ key: "remind.days", count: 3 });
    expect(offsetLabelKey(14)).toEqual({ key: "remind.weeks", count: 2 });
    expect(offsetLabelKey(60)).toEqual({ key: "remind.months", count: 2 });
  });
});
