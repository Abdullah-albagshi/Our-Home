import { describe, expect, it } from "vitest";
import { addMonths, formatDMY } from "./dates";

describe("addMonths", () => {
  it("adds whole years", () => {
    expect(addMonths("2026-12-16", 12)).toBe("2027-12-16");
    expect(addMonths("2026-12-16", 24)).toBe("2028-12-16");
  });
  it("clamps to the end of shorter months", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28");
  });
});

describe("formatDMY", () => {
  it("shows a plain date as dd/mm/yyyy", () => {
    expect(formatDMY("2026-12-05")).toBe("05/12/2026");
  });
  it("shows a timestamp's local day", () => {
    expect(formatDMY(new Date(2023, 10, 30, 18, 45))).toBe("30/11/2023");
  });
});
