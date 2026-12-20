import { describe, expect, it } from "vitest";
import { estimatedPrice } from "./grocery-catalog";

describe("estimatedPrice", () => {
  it("uses the catalog price times a whole-number quantity", () => {
    expect(estimatedPrice({ name: "Eggs", quantity: 1 })).toBe(22);
    expect(estimatedPrice({ name: "بيض", quantity: 2 })).toBe(44);
  });

  it("counts a missing or fractional quantity sensibly", () => {
    expect(estimatedPrice({ name: "Eggs", quantity: null })).toBe(22);
    expect(estimatedPrice({ name: "Eggs", quantity: 0.5 })).toBe(22);
  });

  it("has no estimate for items outside the catalog", () => {
    expect(estimatedPrice({ name: "Grandma's special jam", quantity: 1 })).toBeUndefined();
  });
});
