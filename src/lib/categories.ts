/** Spending categories with built-in Arabic/English names. Purchases keep free text, so unknown ones show as typed. */
export const CATEGORIES = [
  "Groceries",
  "Food",
  "Bills",
  "Fuel",
  "Pharmacy",
  "Electronics",
  "Home",
  "Clothes",
  "Car",
  "Kids",
  "Health",
  "Entertainment",
  "Travel",
  "Other",
] as const;

export type CategoryKey = (typeof CATEGORIES)[number];

const AR: Record<CategoryKey, string> = {
  Groceries: "مقاضي",
  Food: "مطاعم وقهوة",
  Bills: "فواتير",
  Fuel: "وقود",
  Pharmacy: "صيدلية",
  Electronics: "إلكترونيات",
  Home: "البيت",
  Clothes: "ملابس",
  Car: "السيارة",
  Kids: "الأطفال",
  Health: "صحة",
  Entertainment: "ترفيه",
  Travel: "سفر",
  Other: "أخرى",
};

/** Finds the built-in category for "groceries", "مقاضي", etc. */
export function categoryKey(raw: string | null | undefined): CategoryKey | null {
  const v = raw?.trim().toLowerCase();
  if (!v) return null;
  return CATEGORIES.find((c) => c.toLowerCase() === v || AR[c] === raw?.trim()) ?? null;
}

export function categoryLabel(raw: string | null | undefined, locale: string, fallback: string): string {
  if (!raw?.trim()) return fallback;
  const key = categoryKey(raw);
  if (!key) return raw.trim();
  return locale === "ar" ? AR[key] : key;
}

/** Same category regardless of language or case. */
export function sameCategory(a: string | null | undefined, b: string | null | undefined): boolean {
  const ka = categoryKey(a);
  const kb = categoryKey(b);
  if (ka || kb) return ka === kb;
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
}
