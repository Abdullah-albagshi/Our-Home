import { describe, expect, it } from "vitest";
import { addDays, todayISO } from "./dates";
import { CATALOG } from "./grocery-catalog";
import {
  covers,
  DISHES,
  catalogById,
  defaultLocation,
  expiryState,
  missingIngredients,
  pantryRowForBought,
  plannedDishes,
  sortPantry,
  suggestExpiry,
  weekDays,
  weekStart,
  type Meal,
  type MealPlanEntry,
} from "./kitchen";

const entry = (over: Partial<MealPlanEntry>): MealPlanEntry => ({
  id: "e", household_id: "h", day: "2026-12-17", slot: "lunch", dish_key: null, meal_id: null, created_by: null, created_at: "",
  ...over,
});

describe("kitchen", () => {
  it("only uses catalog items that exist", () => {
    for (const d of DISHES) for (const id of d.ingredients) expect(catalogById(id), `${d.key}: ${id}`).toBeDefined();
    expect(new Set(DISHES.map((d) => d.key)).size).toBe(DISHES.length);
  });

  it("starts the week on Sunday", () => {
    expect(weekStart("2026-12-17")).toBe("2026-12-13"); // Thursday
    expect(weekStart("2026-12-13")).toBe("2026-12-13");
    expect(weekStart("2026-12-19")).toBe("2026-12-13"); // Saturday
    expect(weekDays("2026-12-27")).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("suggests where things are kept and when they expire", () => {
    const milk = CATALOG.find((c) => c.id === "milk");
    const rice = CATALOG.find((c) => c.id === "rice");
    const eggs = CATALOG.find((c) => c.id === "eggs");
    const chicken = CATALOG.find((c) => c.id === "chicken");
    expect(defaultLocation(milk)).toBe("fridge");
    expect(defaultLocation(rice)).toBe("cupboard");
    expect(defaultLocation(undefined)).toBe("fridge");
    expect(suggestExpiry(milk, "fridge", "2026-12-17")).toBe("2026-12-24");
    expect(suggestExpiry(eggs, "fridge", "2026-12-17")).toBe("2027-01-07");
    expect(suggestExpiry(chicken, "freezer", "2026-12-17")).toBe(addDays("2026-12-17", 90));
    expect(suggestExpiry(undefined, "fridge", "2026-12-17")).toBeNull();
  });

  it("labels and sorts by expiry", () => {
    const today = todayISO();
    expect(expiryState(addDays(today, -1))).toBe("expired");
    expect(expiryState(today)).toBe("soon");
    expect(expiryState(addDays(today, 10))).toBe("ok");
    expect(expiryState(null)).toBe("none");
    const sorted = sortPantry([
      { name: "b", expires_on: null },
      { name: "a", expires_on: "2027-01-05" },
      { name: "c", expires_on: "2026-12-20" },
    ]);
    expect(sorted.map((s) => s.name)).toEqual(["c", "a", "b"]);
  });

  it("matches brands and both languages", () => {
    const rice = { item: catalogById("rice"), name: "rice" };
    expect(covers("Aldoha rice", rice)).toBe(true);
    expect(covers("رز", rice)).toBe(true);
    expect(covers("أرز", rice)).toBe(true);
    expect(covers("Sugar", rice)).toBe(false);
    const breast = { item: catalogById("chicken_breast"), name: "" };
    expect(covers("Chicken", breast)).toBe(false);
    expect(covers("Chicken breast", breast)).toBe(true);
    expect(covers("Mum's sauce", { item: undefined, name: "mum's sauce" })).toBe(true);
  });

  it("lists what the planned dishes still need", () => {
    const meals: Meal[] = [
      { id: "m1", household_id: "h", name: "Pancakes", emoji: null, ingredients: [{ name: "Eggs" }, { name: "Maple syrup" }], notes: null, created_by: null, created_at: "" },
    ];
    const dishes = plannedDishes([entry({ dish_key: "kabsa_chicken" }), entry({ meal_id: "m1" }), entry({ dish_key: "gone" })], meals, "en");
    expect(dishes.map((d) => d.name)).toEqual(["Chicken kabsa", "Pancakes"]);
    const today = todayISO();
    const missing = missingIngredients(
      dishes,
      [
        { name: "Aldoha rice", quantity: 2, expires_on: null },
        { name: "دجاج", quantity: null, expires_on: addDays(today, 1) },
        { name: "Onions", quantity: 0, expires_on: null },
        { name: "Tomatoes", quantity: 3, expires_on: addDays(today, -2) },
      ],
      ["Eggs", "Oil"],
    );
    const keys = missing.map((m) => m.key);
    expect(keys).not.toContain("rice");
    expect(keys).not.toContain("chicken");
    expect(keys).not.toContain("eggs");
    expect(keys).not.toContain("oil");
    expect(keys).toContain("onions");
    expect(keys).toContain("tomatoes");
    expect(keys).toContain("custom:maple syrup");
  });

  it("puts bought common foods in the pantry with a rough expiry", () => {
    const g = (name: string) => ({ id: "g1", name, quantity: 2, unit: null });
    expect(pantryRowForBought(g("حليب طازج"), "2026-12-18")).toMatchObject({
      name: "حليب طازج", quantity: 2, location: "fridge", expires_on: "2026-12-25", grocery_item_id: "g1",
    });
    expect(pantryRowForBought(g("خبز"), "2026-12-18")).toMatchObject({ location: "cupboard", expires_on: "2026-12-23" });
    expect(pantryRowForBought(g("بطاطس"), "2026-12-18")).toMatchObject({ location: "cupboard", expires_on: "2027-01-17" });
    expect(pantryRowForBought(g("Frozen chicken"), "2026-12-18")?.location).toBe("freezer");
    expect(pantryRowForBought(g("Baby formula"), "2026-12-18")).not.toBeNull();
    expect(pantryRowForBought(g("Shampoo"), "2026-12-18")).toBeNull();
    expect(pantryRowForBought(g("Toilet paper"), "2026-12-18")).toBeNull();
    expect(pantryRowForBought(g("Grandma's sauce"), "2026-12-18")).toBeNull();
  });
});
