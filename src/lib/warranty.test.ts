import { describe, expect, it } from "vitest";
import { addMonths, todayISO } from "./dates";
import { computeEndDate, warrantyStatus } from "./warranty";

describe("computeEndDate", () => {
  it("uses 1 and 2 year presets", () => {
    expect(computeEndDate("2026-03-10", "12", "")).toBe("2027-03-10");
    expect(computeEndDate("2026-03-10", "24", "")).toBe("2028-03-10");
  });
  it("uses the custom date as is", () => {
    expect(computeEndDate("2026-03-10", "custom", "2026-09-01")).toBe("2026-09-01");
  });
});

describe("warrantyStatus", () => {
  it("classifies by days left", () => {
    expect(warrantyStatus(todayISO()).kind).toBe("today");
    expect(warrantyStatus(addMonths(todayISO(), 12)).kind).toBe("active");
    expect(warrantyStatus(addMonths(todayISO(), 1)).kind).toBe("soon");
    expect(warrantyStatus(addMonths(todayISO(), -1)).kind).toBe("expired");
  });
});
