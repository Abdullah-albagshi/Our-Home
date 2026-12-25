import { sizeOf } from "./carrefour";
import type { Lang, StoreProduct } from "./types";
import { fetchText, nextFlightPayload, sliceJson } from "./util";

/**
 * Ninja (ananinja.com), the quick-delivery app, has a Next.js website whose search page
 * carries every matching product in its server payload as `searchedProducts`, with Arabic
 * and English names and prices in halalas. It sells groceries plus beauty, home and more,
 * so it also answers searches for things that aren't groceries.
 */
const BASE = "https://ananinja.com/sa";
export const ninjaSearchUrl = (q: string, lang: Lang) => `${BASE}/${lang}/search?q=${encodeURIComponent(q)}`;

interface NinjaProduct {
  productId?: string;
  name?: string;
  nameAr?: string;
  priceCents?: number;
  discountedPriceCents?: number;
  originalPriceCents?: number;
  isAvailable?: boolean;
  quantity?: number;
  type?: string;
  medias?: { url?: string }[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function parseNinja(html: string, lang: Lang): StoreProduct[] {
  const payload = nextFlightPayload(html) || html;
  const at = payload.indexOf('"searchedProducts":[');
  if (at < 0) throw new Error("not a Ninja search page");
  const json = sliceJson(payload, payload.indexOf("[", at));
  if (!json) return [];
  let list: NinjaProduct[];
  try {
    list = JSON.parse(json);
  } catch {
    return [];
  }
  const out: StoreProduct[] = [];
  for (const p of list) {
    if (!p.productId || (p.type && p.type !== "product")) continue;
    const cents = p.discountedPriceCents || p.priceCents;
    if (!cents || cents <= 0) continue;
    const price = cents / 100;
    const was = p.originalPriceCents && p.originalPriceCents > cents ? p.originalPriceCents / 100 : undefined;
    const name = ((lang === "ar" ? p.nameAr : p.name) || p.name || p.nameAr || "").replace(/\s+/g, " ").trim();
    if (!name) continue;
    out.push({
      store: "ninja",
      id: p.productId,
      name,
      size: sizeOf(name),
      price,
      regularPrice: was,
      inStock: p.isAvailable !== false && (p.quantity ?? 1) > 0,
      // The site redirects to the right slug, so an approximate one is fine.
      url: `${BASE}/${lang}/product/${slug(p.name ?? "") || "p"}-${p.productId}`,
      image: p.medias?.[0]?.url ? `${p.medias[0].url}?w=256&q=75` : undefined,
    });
  }
  return out;
}

export async function searchNinja(q: string, lang: Lang): Promise<StoreProduct[]> {
  return parseNinja(await fetchText(ninjaSearchUrl(q, lang)), lang);
}
