import type { StoreProduct } from "./types";
import { latinDigits } from "./util";

/** Folds Arabic spelling variants so "البيض" and "بيض" or "أ/ا" compare equal. */
export function normalizeText(s: string): string {
  return latinDigits(s)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // harakat and tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(s: string): string[] {
  return normalizeText(s)
    .split(" ")
    .map((w) => (w.startsWith("ال") && w.length > 4 ? w.slice(2) : w))
    .map((w) => (w.length > 3 && /^[a-z]+s$/.test(w) ? w.slice(0, -1) : w)) // eggs → egg
    .filter((w) => w.length > 1);
}

/**
 * How well a product name answers a search, 0..1. Whole-word hits count fully,
 * partial hits (بيض inside بيضاء) count a little, so real eggs rank above white beans.
 */
export function matchScore(query: string, name: string): number {
  const q = tokens(query);
  if (!q.length) return 0;
  const n = tokens(name);
  let score = 0;
  for (const w of q) {
    if (n.includes(w)) score += 1;
    // A short word inside a longer one is usually another product ("ماي" in "مايونيز").
    else if (w.length >= 4 && n.some((t) => t.startsWith(w) || (t.length >= 4 && w.startsWith(t)))) score += 0.6;
    else if (n.some((t) => t.includes(w))) score += 0.15;
  }
  // Prefer names whose first words are the search, and shorter names (fewer extras).
  const lead = n.slice(0, 3).some((t) => t === q[0]) ? 0.05 : 0;
  return Math.min(1, score / q.length + lead - Math.min(0.05, n.length * 0.003));
}

export interface RankOptions {
  /** Words that mark a different product (chocolate eggs, mayonnaise for water…). */
  exclude?: string[];
  /** The usual pack size; products sold in another unit (grams vs pieces) rank lower. */
  size?: string;
  min?: number;
}

export function hasExcluded(name: string, exclude: string[] = []): boolean {
  if (!exclude.length) return false;
  const n = ` ${normalizeText(name)} `;
  return exclude.some((w) => {
    const x = normalizeText(w);
    return x && (n.includes(` ${x} `) || n.includes(` ال${x} `) || n.includes(` ${x}`) || (x.length >= 4 && n.includes(x)));
  });
}

export function rankProducts(query: string, products: StoreProduct[], opts: RankOptions | number = {}): StoreProduct[] {
  const { exclude = [], size, min = 0.5 } = typeof opts === "number" ? { min: opts } : opts;
  const want = parseSize(size);
  return products
    .filter((p) => !hasExcluded(p.name, exclude))
    .map((p) => {
      let s = matchScore(query, `${p.brand ?? ""} ${p.name}`);
      const got = want && parseSize(p.size);
      if (want && got && got.unit !== want.unit) s -= 0.3;
      return { p, s };
    })
    .filter((x) => x.s >= min)
    .sort((a, b) => b.s - a.s || Number(b.p.inStock) - Number(a.p.inStock) || a.p.price - b.p.price)
    .map((x) => x.p);
}

/** Parses "30 pcs", "1.75 L", "500 غرام" into a base amount (pieces, ml or g). */
export function parseSize(size?: string): { amount: number; unit: "pcs" | "ml" | "g" } | null {
  if (!size) return null;
  const m = normalizeText(size).match(/([\d.]+)\s*([a-z؀-ۿ]+)?/);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2] ?? "";
  if (!Number.isFinite(n) || n <= 0) return null;
  if (/^(l|ltr|liter|litre|لتر)$/.test(u)) return { amount: n * 1000, unit: "ml" };
  if (/^(ml|مل)$/.test(u)) return { amount: n, unit: "ml" };
  if (/^(kg|كجم|كيلو|كغ|كيلوغرام)$/.test(u)) return { amount: n * 1000, unit: "g" };
  if (/^(g|gm|gr|غ|غرام|جرام|جم)$/.test(u)) return { amount: n, unit: "g" };
  if (/^(pc|pcs|pieces|piece|حبه|قطعه|قطع|حبات|بيضه|بيضات)$/.test(u) || !u) return { amount: n, unit: "pcs" };
  return null;
}

/**
 * Among ranked products, the one whose pack is closest to the size the user usually buys
 * (e.g. a 30-egg tray rather than a 6-pack). Falls back to the first in-stock match.
 */
export function closestToSize(products: StoreProduct[], target?: string): StoreProduct | undefined {
  const inStock = products.filter((p) => p.inStock);
  const pool = inStock.length ? inStock : products;
  const want = parseSize(target);
  if (!want) return pool[0];
  let best: StoreProduct | undefined;
  let bestDiff = Infinity;
  for (const p of pool.slice(0, 8)) {
    const got = parseSize(p.size) ?? parseSize(p.name.match(/[\d.٠-٩]+\s*\S+$/)?.[0]);
    if (!got || got.unit !== want.unit) continue;
    const diff = Math.abs(Math.log(got.amount / want.amount));
    if (diff < bestDiff) {
      best = p;
      bestDiff = diff;
    }
  }
  return best ?? pool[0];
}
