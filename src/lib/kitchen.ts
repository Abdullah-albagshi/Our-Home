import { addDays, daysUntil } from "./dates";
import { CATALOG, matchCatalog, norm, type CatalogItem, type CategoryId } from "./grocery-catalog";

/** Pantry and meal planner: types, built-in Saudi dishes and the shopping logic. */

export type PantryLocation = "fridge" | "freezer" | "cupboard";
export const PANTRY_LOCATIONS: PantryLocation[] = ["fridge", "freezer", "cupboard"];

export type MealSlot = "breakfast" | "lunch" | "dinner";
export const MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner"];

export interface PantryItem {
  id: string; household_id: string; name: string; quantity: number | null; unit: string | null
  location: PantryLocation; expires_on: string | null; notes: string | null; remind_offsets: number[]
  /** The grocery it came from when ticking it as bought added it here. */
  grocery_item_id?: string | null
  /** Put it on the grocery list when it's used up or reaches low_at. */
  auto_list: boolean
  /** The amount that counts as running low; null = only when finished. */
  low_at: number | null
  created_by: string | null; created_at: string
}

export interface Ingredient { name: string; quantity?: number | null }

export interface Meal {
  id: string; household_id: string; name: string; emoji: string | null; ingredients: Ingredient[]
  notes: string | null; created_by: string | null; created_at: string
}

export interface MealPlanEntry {
  id: string; household_id: string; day: string; slot: MealSlot; dish_key: string | null
  meal_id: string | null; created_by: string | null; created_at: string
}

export interface Dish {
  key: string; en: string; ar: string; emoji: string; slots: MealSlot[]
  /** Catalog ids of what it needs. */
  ingredients: string[]
}

const L: MealSlot[] = ["lunch"];
const LD: MealSlot[] = ["lunch", "dinner"];
const B: MealSlot[] = ["breakfast"];
const BD: MealSlot[] = ["breakfast", "dinner"];
const D: MealSlot[] = ["dinner"];

/** Dishes Saudi homes cook often, with the catalog items each one needs. */
export const DISHES: Dish[] = [
  { key: "kabsa_chicken", en: "Chicken kabsa", ar: "كبسة دجاج", emoji: "🍗", slots: L, ingredients: ["chicken", "rice", "onions", "tomatoes", "tomato_paste", "garlic", "carrots", "kabsa_spice", "dried_lemon", "oil"] },
  { key: "kabsa_lamb", en: "Lamb kabsa", ar: "كبسة لحم", emoji: "🍖", slots: L, ingredients: ["lamb", "rice", "onions", "tomatoes", "tomato_paste", "kabsa_spice", "cardamom", "dried_lemon", "ghee"] },
  { key: "mandi", en: "Chicken mandi", ar: "مندي دجاج", emoji: "🍛", slots: L, ingredients: ["chicken", "rice", "onions", "kabsa_spice", "cardamom", "cloves", "ghee"] },
  { key: "jareesh", en: "Jareesh", ar: "جريش", emoji: "🥣", slots: LD, ingredients: ["jareesh", "laban", "chicken", "onions", "ghee", "cumin", "dried_lemon"] },
  { key: "qursan", en: "Qursan", ar: "قرصان", emoji: "🫓", slots: L, ingredients: ["wheat_flour", "lamb", "zucchini", "eggplant", "tomatoes", "onions", "tomato_paste", "spices"] },
  { key: "marqooq", en: "Marqooq", ar: "مرقوق", emoji: "🥘", slots: L, ingredients: ["wheat_flour", "lamb", "zucchini", "pumpkin", "potatoes", "tomatoes", "onions", "tomato_paste", "spices"] },
  { key: "saleeg", en: "Saleeg", ar: "سليق", emoji: "🍚", slots: L, ingredients: ["rice", "chicken", "milk", "butter", "cardamom", "bay_leaves"] },
  { key: "maqluba", en: "Maqluba", ar: "مقلوبة", emoji: "🍆", slots: L, ingredients: ["rice", "chicken", "eggplant", "cauliflower", "onions", "spices", "oil"] },
  { key: "biryani", en: "Chicken biryani", ar: "برياني دجاج", emoji: "🍛", slots: L, ingredients: ["chicken", "rice", "yogurt", "onions", "tomatoes", "ginger", "garlic", "spices", "oil"] },
  { key: "sayadiyah", en: "Sayadiyah (fish and rice)", ar: "صيادية", emoji: "🐟", slots: L, ingredients: ["fish", "rice", "onions", "cumin", "lemons", "oil"] },
  { key: "bamia", en: "Okra stew with rice", ar: "بامية باللحم", emoji: "🍲", slots: L, ingredients: ["okra", "lamb", "tomatoes", "tomato_paste", "garlic", "coriander", "rice"] },
  { key: "lentil_soup", en: "Lentil soup", ar: "شوربة عدس", emoji: "🥣", slots: D, ingredients: ["lentils", "onions", "carrots", "cumin", "lemons"] },
  { key: "bechamel", en: "Macaroni béchamel", ar: "مكرونة بشاميل", emoji: "🧀", slots: LD, ingredients: ["macaroni", "minced_meat", "milk", "butter", "flour", "onions", "mozzarella"] },
  { key: "spaghetti", en: "Spaghetti bolognese", ar: "سباغيتي باللحم", emoji: "🍝", slots: LD, ingredients: ["spaghetti", "minced_meat", "pasta_sauce", "onions", "garlic"] },
  { key: "shawarma", en: "Chicken shawarma", ar: "شاورما دجاج", emoji: "🌯", slots: D, ingredients: ["chicken_breast", "garlic", "arabic_bread", "pickles", "fries", "mayo"] },
  { key: "burgers", en: "Burgers", ar: "برجر", emoji: "🍔", slots: D, ingredients: ["burger_patties", "burger_buns", "cheese_slices", "lettuce", "tomatoes", "fries"] },
  { key: "fattoush", en: "Fattoush", ar: "فتوش", emoji: "🥗", slots: LD, ingredients: ["lettuce", "tomatoes", "cucumbers", "radish", "mint", "arabic_bread", "lemons", "olive_oil"] },
  { key: "hummus", en: "Hummus", ar: "حمص بالطحينة", emoji: "🫘", slots: BD, ingredients: ["chickpeas", "tahini", "lemons", "garlic", "olive_oil"] },
  { key: "foul", en: "Foul", ar: "فول", emoji: "🫘", slots: B, ingredients: ["foul", "olive_oil", "cumin", "lemons", "tomatoes", "arabic_bread"] },
  { key: "shakshuka", en: "Shakshuka", ar: "شكشوكة", emoji: "🍳", slots: BD, ingredients: ["eggs", "tomatoes", "onions", "capsicum", "olive_oil", "arabic_bread"] },
  { key: "balaleet", en: "Balaleet", ar: "بلاليط", emoji: "🍜", slots: B, ingredients: ["vermicelli", "eggs", "sugar", "saffron", "cardamom", "rose_water"] },
  { key: "tamees_cheese", en: "Tamees with cheese", ar: "تميس بالجبن", emoji: "🫓", slots: B, ingredients: ["tamees", "cream_cheese", "honey"] },
  { key: "sambousa", en: "Sambousa", ar: "سمبوسة", emoji: "🥟", slots: D, ingredients: ["samosa", "oil"] },
  { key: "luqaimat", en: "Luqaimat", ar: "لقيمات", emoji: "🍯", slots: D, ingredients: ["flour", "yeast", "sugar", "date_syrup", "cardamom", "oil"] },
];

const DISH_BY_KEY = new Map(DISHES.map((d) => [d.key, d]));
const CATALOG_BY_ID = new Map(CATALOG.map((c) => [c.id, c]));

export const dishByKey = (key: string) => DISH_BY_KEY.get(key);
export const catalogById = (id: string) => CATALOG_BY_ID.get(id);

// ---------------------------------------------------------------- pantry defaults

const FRIDGE: CategoryId[] = ["vegetables", "fruits", "dairy", "cheese", "meat"];
const FREEZER: CategoryId[] = ["frozen"];

/** Items kept somewhere other than the rest of their category. */
const ITEM_LOCATION: Record<string, PantryLocation> = {
  potatoes: "cupboard", sweet_potatoes: "cupboard", onions: "cupboard", red_onions: "cupboard", garlic: "cupboard",
  pumpkin: "cupboard", bananas: "cupboard", frozen_chicken: "freezer", shrimp: "freezer",
};

export function defaultLocation(item: CatalogItem | undefined): PantryLocation {
  if (!item) return "fridge";
  if (ITEM_LOCATION[item.id]) return ITEM_LOCATION[item.id];
  if (FREEZER.includes(item.category)) return "freezer";
  return FRIDGE.includes(item.category) ? "fridge" : "cupboard";
}

/** Typical days until something goes off, by where it's kept. Null when it keeps for ages. */
const SHELF_DAYS: Record<PantryLocation, Partial<Record<CategoryId, number>>> = {
  fridge: { vegetables: 7, fruits: 7, dairy: 7, cheese: 21, meat: 2, bakery: 5, canned: 5, pantry: 30 },
  freezer: { meat: 90, frozen: 90, bakery: 30, vegetables: 60, fruits: 60, dairy: 30 },
  cupboard: { pantry: 180, canned: 365, spices: 365, baking: 180, drinks: 180, coffee_tea: 180, snacks: 60, candy: 180, bakery: 3, fruits: 5, vegetables: 5 },
};
/** Typical days for single items, outside the freezer. Rough guides, not printed dates. */
const ITEM_DAYS: Record<string, number> = {
  // vegetables
  potatoes: 30, sweet_potatoes: 21, onions: 30, red_onions: 30, garlic: 60, ginger: 21, pumpkin: 30, carrots: 21,
  cabbage: 14, beetroot: 14, lemons: 21, lettuce: 5, spinach: 4, parsley: 5, coriander: 5, mint: 5, dill: 5,
  arugula: 4, mushrooms: 5, avocado: 5, broccoli: 5,
  // fruits
  bananas: 5, apples: 30, oranges: 21, mandarins: 14, pomegranate: 30, kiwi: 14, strawberries: 4, figs: 3,
  mango: 5, peaches: 5, pineapple: 5, dates: 90, dates_sukkari: 90, ajwa: 90,
  // dairy and cheese
  eggs: 21, yogurt: 14, nada_yogurt: 14, greek_yogurt: 14, labneh: 14, butter: 60, ghee: 180, vegetable_ghee: 180,
  long_life_milk: 90, powder_milk: 180, condensed_milk: 365, evaporated_milk: 365,
  feta: 30, halloumi: 30, akkawi: 30, cream_cheese: 30, puck: 30, kiri: 60, triangles: 60, parmesan: 60,
  // bread
  bread: 5, burger_buns: 5, arabic_bread: 3, samoli: 2, tamees: 2, croissant: 3, tortilla: 14,
  // cold cuts
  mortadella: 7, turkey_slices: 5, sausage: 7,
  // baby food
  baby_milk: 30, cerelac: 30,
};

/** Categories that aren't food, so they never go in the pantry by themselves. */
const NOT_FOOD: CategoryId[] = ["household", "plastic", "personal", "baby"];
const FOOD_EXCEPTIONS = new Set(["baby_milk", "cerelac"]);

/** Suggested expiry date for a new pantry item, or null to leave it blank. */
export function suggestExpiry(item: CatalogItem | undefined, location: PantryLocation, today: string): string | null {
  if (!item) return null;
  const days = (location !== "freezer" ? ITEM_DAYS[item.id] : undefined) ?? SHELF_DAYS[location][item.category];
  return days ? addDays(today, days) : null;
}

/** The pantry row for a grocery that was just ticked as bought, or null when it isn't a common food. */
export function pantryRowForBought(
  grocery: { id: string; name: string; quantity: number | null; unit: string | null },
  today: string,
) {
  const item = matchCatalog(grocery.name);
  if (!item || (NOT_FOOD.includes(item.category) && !FOOD_EXCEPTIONS.has(item.id))) return null;
  const location = defaultLocation(item);
  return {
    name: grocery.name.trim(),
    quantity: grocery.quantity,
    unit: grocery.unit,
    location,
    expires_on: suggestExpiry(item, location, today),
    notes: null,
    grocery_item_id: grocery.id,
  };
}

export type ExpiryState = "expired" | "soon" | "ok" | "none";

/** Expired, or within `soonDays` of it. */
export function expiryState(expires: string | null, soonDays = 3): ExpiryState {
  if (!expires) return "none";
  const d = daysUntil(expires);
  return d < 0 ? "expired" : d <= soonDays ? "soon" : "ok";
}

/** Expired first, then soonest to expire, then the ones with no date, by name. */
export function sortPantry<T extends Pick<PantryItem, "expires_on" | "name">>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.expires_on && b.expires_on) return a.expires_on.localeCompare(b.expires_on) || a.name.localeCompare(b.name);
    if (a.expires_on) return -1;
    if (b.expires_on) return 1;
    return a.name.localeCompare(b.name);
  });
}

// ---------------------------------------------------------------- week

/** The Sunday that starts the week holding this day (the Saudi working week starts on Sunday). */
export function weekStart(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return addDays(iso, -new Date(y, m - 1, d).getDay());
}

export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

// ---------------------------------------------------------------- shopping for planned meals

/** An ingredient as the planner sees it: its catalog item when known, and a display name. */
export interface NeededIngredient {
  key: string;
  item: CatalogItem | undefined;
  /** The name as typed, for ingredients of the household's own dishes. */
  name: string;
  /** True for ingredients typed by hand: show `name` rather than the catalog's name. */
  typed: boolean;
  quantity: number | null;
  /** Names of the dishes that need it. */
  dishes: string[];
}

export function ingredientName(n: Pick<NeededIngredient, "item" | "name" | "typed">, lang: string) {
  return n.item && !n.typed ? (lang === "ar" ? n.item.ar : n.item.en) : n.name;
}

const words = (s: string) => norm(s).split(" ").filter(Boolean);

/** Plain English words for catalog items whose names carry a variety ("Basmati rice" is "rice" in a recipe). */
const GENERIC: Record<string, string> = {
  rice: "rice", chicken: "chicken", oil: "oil", milk: "milk", fish: "fish", lamb: "lamb", minced_meat: "minced",
  fries: "fries", spices: "spices", cream_cheese: "cream cheese", samosa: "samosa",
};

/** Names that mean this catalog item, in both languages. */
function namesFor(item: CatalogItem): string[] {
  return [item.en, item.ar, item.search.en, item.search.ar, ...item.aliases, ...(GENERIC[item.id] ? [GENERIC[item.id]] : [])];
}

/**
 * Does something we have (a pantry or list entry) cover this ingredient?
 * Same catalog item, or a name holding all the words of one of its names ("Al Doha rice" covers rice).
 */
export function covers(haveName: string, need: Pick<NeededIngredient, "item" | "name">): boolean {
  const have = matchCatalog(haveName);
  if (need.item) {
    if (have?.id === need.item.id) return true;
    const haveWords = new Set([...words(haveName), ...(have ? [have.en, have.ar].flatMap(words) : [])]);
    return namesFor(need.item).some((n) => {
      const w = words(n);
      return w.length > 0 && w.every((x) => haveWords.has(x));
    });
  }
  const want = norm(need.name);
  return !!want && (norm(haveName) === want || (have != null && have.id === matchCatalog(need.name)?.id));
}

export interface PlannedDish {
  name: string;
  ingredients: { id?: string; name: string; quantity?: number | null }[];
}

/** The planned dishes for a list of plan entries, resolving built-in and custom ones. */
export function plannedDishes(entries: MealPlanEntry[], meals: Meal[], lang: string): PlannedDish[] {
  const byId = new Map(meals.map((m) => [m.id, m]));
  const out: PlannedDish[] = [];
  for (const e of entries) {
    if (e.dish_key) {
      const d = dishByKey(e.dish_key);
      if (d) out.push({ name: lang === "ar" ? d.ar : d.en, ingredients: d.ingredients.map((id) => ({ id, name: id })) });
    } else if (e.meal_id) {
      const m = byId.get(e.meal_id);
      if (m) out.push({ name: m.name, ingredients: m.ingredients ?? [] });
    }
  }
  return out;
}

/**
 * Ingredients the planned dishes need that aren't in the pantry (in stock and not expired)
 * and aren't already on the grocery list.
 */
export function missingIngredients(
  dishes: PlannedDish[],
  pantry: Pick<PantryItem, "name" | "quantity" | "expires_on">[],
  onList: string[],
): NeededIngredient[] {
  const needed = new Map<string, NeededIngredient>();
  for (const dish of dishes) {
    for (const ing of dish.ingredients) {
      const item = ing.id ? catalogById(ing.id) : matchCatalog(ing.name);
      const key = item?.id ?? `custom:${norm(ing.name)}`;
      if (!item && !norm(ing.name)) continue;
      const prev = needed.get(key);
      if (prev) {
        if (!prev.dishes.includes(dish.name)) prev.dishes.push(dish.name);
      } else needed.set(key, { key, item, name: ing.name, typed: !ing.id, quantity: ing.quantity ?? null, dishes: [dish.name] });
    }
  }
  const inStock = pantry
    .filter((p) => (p.quantity == null || p.quantity > 0) && expiryState(p.expires_on) !== "expired")
    .map((p) => p.name);
  const have = [...inStock, ...onList];
  return [...needed.values()].filter((n) => !have.some((h) => covers(h, n)));
}
