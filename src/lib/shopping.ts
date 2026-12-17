import { CATEGORIES, matchCatalog, type CategoryId } from "./grocery-catalog";
import { itemEmoji } from "./catalog-emoji";

/**
 * Store walk order for shopping mode: dry goods first, cold and frozen last so
 * they spend the least time in the trolley. Items the catalog doesn't know go at the end.
 */
export const AISLE_ORDER: CategoryId[] = [
  "vegetables",
  "fruits",
  "bakery",
  "pantry",
  "canned",
  "spices",
  "baking",
  "coffee_tea",
  "snacks",
  "candy",
  "drinks",
  "household",
  "plastic",
  "personal",
  "baby",
  "cheese",
  "dairy",
  "meat",
  "frozen",
];

export type AisleId = CategoryId | "other";

export interface Aisle<T> {
  id: AisleId;
  en: string;
  ar: string;
  emoji: string;
  items: T[];
}

const isCategory = (c: string | null | undefined): c is CategoryId => CATEGORIES.some((x) => x.id === c);

/** The aisle an item belongs in: its saved category if it's a catalog one, else the catalog match. */
export function aisleOf(item: { name: string; category?: string | null }): AisleId {
  if (isCategory(item.category)) return item.category;
  return matchCatalog(item.name)?.category ?? "other";
}

/** Emoji for a list entry, from the catalog item it matches. */
export function emojiFor(name: string): string {
  const c = matchCatalog(name);
  return c ? itemEmoji(c) : "🛒";
}

/** Groups items by aisle in walking order. Empty aisles are left out. */
export function groupByAisle<T extends { name: string; category?: string | null }>(items: T[]): Aisle<T>[] {
  const buckets = new Map<AisleId, T[]>();
  for (const item of items) {
    const id = aisleOf(item);
    buckets.set(id, [...(buckets.get(id) ?? []), item]);
  }
  const order: AisleId[] = [...AISLE_ORDER, "other"];
  return order
    .filter((id) => buckets.has(id))
    .map((id) => {
      const cat = CATEGORIES.find((c) => c.id === id);
      return {
        id,
        en: cat?.en ?? "Other",
        ar: cat?.ar ?? "أخرى",
        emoji: cat?.emoji ?? "🛒",
        items: buckets.get(id)!,
      };
    });
}

export interface SpokenItem {
  name: string;
  quantity: number | null;
}

const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  a: 1, an: 1,
  واحد: 1, وحده: 1, واحدة: 1, اثنين: 2, اثنتين: 2, ثنتين: 2, ثلاث: 3, ثلاثة: 3, اربع: 4, أربع: 4, أربعة: 4, اربعة: 4,
  خمس: 5, خمسة: 5, ست: 6, ستة: 6, سبع: 7, سبعة: 7, ثمان: 8, ثمانية: 8, تسع: 9, تسعة: 9, عشر: 10, عشرة: 10,
};

/** "2 milk", "milk x2", "three eggs", "حليب ٢" → name + quantity. */
function readQuantity(text: string): SpokenItem {
  let s = toLatinDigits(text).trim();
  let quantity: number | null = null;
  const lead = s.match(/^(\d+(?:[.,]\d+)?)\s*[x×]?\s+(.+)$/i);
  const trail = s.match(/^(.+?)\s+[x×]?\s*(\d+(?:[.,]\d+)?)$/i);
  if (lead) {
    quantity = Number(lead[1].replace(",", "."));
    s = lead[2];
  } else if (trail) {
    quantity = Number(trail[2].replace(",", "."));
    s = trail[1];
  } else {
    const [first, ...rest] = s.split(" ");
    const n = NUMBER_WORDS[first.toLowerCase()];
    if (n && rest.length) {
      quantity = n > 1 ? n : null;
      s = rest.join(" ");
    }
  }
  return { name: s.trim(), quantity: quantity && quantity > 0 ? quantity : null };
}

/**
 * Turns what was said to Siri into list items:
 *   "add milk, eggs and 2 bread" → milk, eggs, bread ×2
 *   "أضف حليب وبيض وخبز"         → حليب، بيض، خبز
 * Arabic "و" joins words too ("ماء ورد"), so it only splits there when the next part is a
 * known grocery.
 */
export function parseSpokenItems(text: string): SpokenItem[] {
  const cleaned = text
    .replace(/[.!؟?]+$/g, "")
    .replace(/^\s*(please\s+)?(add|put|buy|get)\s+/i, "")
    .replace(/\s+(to|on)\s+(the\s+|my\s+)?(grocery|groceries|shopping)(\s+list)?\s*$/i, "")
    .replace(/^\s*(لو\s+سمحت\s+)?(أضف|اضف|ضيف|أضيفي|اضيفي|ضيفي|حط|حطي|زد|سجل)\s+/, "")
    .replace(/\s+(في|على|الى|إلى|لل)\s*(قائمة\s+)?(المقاضي|مقاضي|القائمة)\s*$/, "")
    .trim();

  const parts = cleaned
    .split(/\s*(?:,|،|;|\n|\band\b|&|\+|\s+ثم\s+)\s*/i)
    .filter((p) => p && p.trim());

  const out: string[] = [];
  for (const part of parts) {
    const pieces = part.trim().split(/\s+و(?=\S)/);
    let current = pieces[0];
    for (const p of pieces.slice(1)) {
      if (matchCatalog(readQuantity(p).name)) {
        out.push(current);
        current = p;
      } else {
        current += " و" + p;
      }
    }
    out.push(current);
  }

  return out
    .map(readQuantity)
    .filter((i) => i.name.length > 0)
    .slice(0, 30);
}
