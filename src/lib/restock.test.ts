import { describe, expect, it } from "vitest";
import { crossedLow, isRunningLow, onGroceryList, sameName } from "./restock";
import type { GroceryItem } from "./types";

const item = (name: string, extra: Partial<GroceryItem> = {}) => ({ name, checked: false, archived_at: null, ...extra }) as GroceryItem;

describe("restock", () => {
  it("matches names trimmed and case-insensitive", () => {
    expect(sameName(" Milk ", "milk")).toBe(true);
    expect(sameName("حليب", "حليب ")).toBe(true);
    expect(sameName("Milk", "Bread")).toBe(false);
  });

  it("counts only unbought items as on the list", () => {
    expect(onGroceryList([item("Milk")], "milk")).toBe(true);
    expect(onGroceryList([item("Milk", { checked: true })], "milk")).toBe(false);
    expect(onGroceryList([item("Milk", { archived_at: "2026-12-01" })], "milk")).toBe(false);
    expect(onGroceryList(undefined, "milk")).toBe(false);
  });

  it("treats finished as running low when no mark is set", () => {
    expect(isRunningLow(0, null)).toBe(true);
    expect(isRunningLow(1, null)).toBe(false);
    expect(isRunningLow(2, 2)).toBe(true);
    expect(isRunningLow(null, 2)).toBe(false);
  });

  it("fires once when crossing the mark", () => {
    expect(crossedLow(3, 2, 2)).toBe(true);
    expect(crossedLow(2, 1, 2)).toBe(false);
    expect(crossedLow(1, 0, null)).toBe(true);
    expect(crossedLow(0, 1, null)).toBe(false);
  });
});
