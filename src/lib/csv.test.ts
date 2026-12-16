import { describe, expect, it } from "vitest";
import { toCSV } from "./csv";

describe("toCSV", () => {
  it("adds a BOM, quotes commas, quotes and formulas, and keeps Arabic", () => {
    const csv = toCSV(["name", "amount"], [["حليب, كبير", 12.5], ['say "hi"', null], ["=SUM(A1)", 1]]);
    expect(csv).toBe('\uFEFFname,amount\r\n"حليب, كبير",12.5\r\n"say ""hi""",\r\n"=SUM(A1)",1\r\n');
  });
});
