import { describe, expect, it } from "vitest";
import { parseAmount } from "./amount";

describe("parseAmount", () => {
  it("reads currency-formatted amounts", () => {
    expect(parseAmount("SAR 1,234.50")).toBe(1234.5);
    expect(parseAmount("23.75 ر.س")).toBe(23.75);
    expect(parseAmount("﷼ 9")).toBe(9);
  });
  it("reads Arabic digits and separators", () => {
    expect(parseAmount("‏١٬٢٣٤٫٥٠ ر.س")).toBe(1234.5);
    expect(parseAmount("٤٥")).toBe(45);
  });
  it("treats a trailing comma with 1–2 digits as the decimal mark", () => {
    expect(parseAmount("23,50")).toBe(23.5);
    expect(parseAmount("1,234")).toBe(1234);
  });
  it("accepts plain numbers and rejects junk", () => {
    expect(parseAmount(42)).toBe(42);
    expect(parseAmount("free")).toBeNull();
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(-5)).toBeNull();
  });
});
