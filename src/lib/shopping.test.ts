import { describe, expect, it } from "vitest";
import { aisleOf, groupByAisle, parseSpokenItems } from "./shopping";

const names = (text: string) => parseSpokenItems(text).map((i) => i.name);

describe("parseSpokenItems", () => {
  it("splits English lists and drops 'add … to the list'", () => {
    expect(names("Add milk, eggs and bread to the grocery list")).toEqual(["milk", "eggs", "bread"]);
  });

  it("reads quantities in digits, Arabic digits and words", () => {
    expect(parseSpokenItems("2 milk and three eggs")).toEqual([
      { name: "milk", quantity: 2 },
      { name: "eggs", quantity: 3 },
    ]);
    expect(parseSpokenItems("حليب ٢")).toEqual([{ name: "حليب", quantity: 2 }]);
  });

  it("splits Arabic on و only before a known grocery", () => {
    expect(names("أضف حليب وبيض وخبز")).toEqual(["حليب", "بيض", "خبز"]);
    expect(names("ماء ورد")).toEqual(["ماء ورد"]);
    expect(names("ضيف طماطم، خيار")).toEqual(["طماطم", "خيار"]);
  });

  it("returns nothing for empty input", () => {
    expect(parseSpokenItems("  ")).toEqual([]);
  });
});

describe("groupByAisle", () => {
  it("orders aisles for a store walk, with frozen last and unknown items after", () => {
    const groups = groupByAisle([
      { name: "Something odd" },
      { name: "Milk" },
      { name: "Tomatoes" },
      { name: "طماطم" },
    ]);
    expect(groups.map((g) => g.id)).toEqual(["vegetables", "dairy", "other"]);
    expect(groups[0].items).toHaveLength(2);
  });

  it("prefers the saved catalog category", () => {
    expect(aisleOf({ name: "Something odd", category: "frozen" })).toBe("frozen");
    expect(aisleOf({ name: "Milk", category: "Groceries" })).toBe("dairy");
  });
});
