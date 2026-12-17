import type { Lang, StoreProduct } from "./types";
import { fetchText, nextFlightPayload, sliceJson, toNumber } from "./util";

/**
 * LuLu (gcc.luluhypermarket.com) is a Next.js site. Its Saudi search page embeds the result
 * list, with Saudi prices, in the page's server component payload. Its search works best in
 * English, so Arabic words are first turned into LuLu's own English search term.
 * Not wired in yet: LuLu answers requests from hosting servers with 403.
 */
interface LuluProduct {
  pk: string | number;
  name: string;
  price?: string;
  retail_price?: string;
  in_stock?: boolean;
  absolute_url?: string;
  attributes?: { brand?: string; content?: string; main_ean?: string };
  productimage_set?: { image?: string }[];
}

const BASE = "https://gcc.luluhypermarket.com";
export const luluSearchUrl = (q: string, lang: Lang) =>
  `${BASE}/${lang}-sa/list/?search_text=${encodeURIComponent(q)}`;

// LuLu shows 99999 for products with no price at the default branch.
const NO_PRICE = 99_999;

export function parseLulu(html: string, lang: Lang): StoreProduct[] {
  const payload = nextFlightPayload(html);
  const at = payload.indexOf('"products":[');
  if (at < 0) return [];
  const json = sliceJson(payload, at + '"products":'.length);
  if (!json) return [];
  const out: StoreProduct[] = [];
  for (const p of JSON.parse(json) as LuluProduct[]) {
    const price = toNumber(p.price);
    if (price == null || price <= 0 || price >= NO_PRICE) continue;
    const regular = toNumber(p.retail_price);
    out.push({
      store: "lulu",
      id: String(p.pk),
      name: p.name,
      brand: p.attributes?.brand,
      size: p.attributes?.content,
      price,
      regularPrice: regular && regular > price && regular < NO_PRICE ? regular : undefined,
      inStock: p.in_stock !== false,
      url: p.absolute_url ? `${BASE}/${lang}-sa${p.absolute_url}` : luluSearchUrl(p.name, lang),
      image: p.productimage_set?.[0]?.image,
      barcode: p.attributes?.main_ean,
    });
  }
  return out;
}

/** LuLu's own Arabic → English search mapping (بيض → eggs). Falls back to the text as typed. */
async function luluTerm(q: string): Promise<string> {
  if (!/[؀-ۿ]/.test(q)) return q;
  try {
    const res = JSON.parse(await fetchText(`${BASE}/api/search-redirection?search_text=${encodeURIComponent(q)}`, {}, 5_000));
    const path = typeof res.url_path === "string" ? res.url_path : "";
    return new URLSearchParams(path.split("?")[1] ?? "").get("search_text") || q;
  } catch {
    return q;
  }
}

export async function searchLulu(q: string, lang: Lang, en?: string): Promise<StoreProduct[]> {
  const term = en || (await luluTerm(q));
  return parseLulu(await fetchText(luluSearchUrl(term, lang)), lang);
}
