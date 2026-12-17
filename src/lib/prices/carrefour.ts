import type { Lang, StoreProduct } from "./types";
import { fetchText, nextFlightPayload, toNumber } from "./util";

/**
 * Carrefour Saudi (carrefourksa.com) renders its search results on the server. Each product
 * card in the page payload carries productId, productName, sellingPrice, markedPrice and
 * productUrl next to each other, so each card is read from the text around its name.
 */
const BASE = "https://www.carrefourksa.com";
export const carrefourSearchUrl = (q: string, lang: Lang) =>
  `${BASE}/mafsau/${lang}/search?keyword=${encodeURIComponent(q)}`;

const str = (s: string, key: string) => s.match(new RegExp(`"${key}":"((?:[^"\\\\]|\\\\.)*)"`))?.[1];
const num = (s: string, key: string) => toNumber(s.match(new RegExp(`"${key}":([\\d.]+)`))?.[1]);

export function parseCarrefour(html: string, lang: Lang): StoreProduct[] {
  const payload = nextFlightPayload(html) || html.replace(/\\"/g, '"');
  const out: StoreProduct[] = [];
  const seen = new Set<string>();
  for (const m of payload.matchAll(/"productId":"(\w+)","productName":"((?:[^"\\]|\\.)*)"/g)) {
    const id = m[1];
    if (seen.has(id)) continue;
    // The card's fields follow its name; stop at the next card.
    const rest = payload.slice(m.index! + m[0].length, m.index! + 3000);
    const card = rest.split('"productId":"')[0];
    const price = num(card, "sellingPrice");
    if (price == null || price <= 0) continue;
    seen.add(id);
    const marked = num(card, "markedPrice");
    const before = payload.slice(Math.max(0, m.index! - 600), m.index!);
    const image = [...before.matchAll(/https:\/\/cdn\.mafrservices\.com\/[^"?]+\.(?:jpg|png|webp)/g)].pop()?.[0];
    const path = str(card, "productUrl");
    const name = JSON.parse(`"${m[2]}"`) as string;
    out.push({
      store: "carrefour",
      id,
      name,
      size: name.match(/(\d+(?:\.\d+)?\s*(?:x\s*\d+\s*)?(?:kg|g|ml|l|litre|liter|pcs|كجم|جم|غرام|مل|لتر|حبة|بيضة|قطعة))\b/i)?.[1],
      price,
      regularPrice: marked && marked > price ? marked : undefined,
      inStock: !/"isOutOfStock":true|"stockStatus":"OUT/.test(card),
      url: path ? `${BASE}${path}` : carrefourSearchUrl(name, lang),
      image,
    });
  }
  return out;
}

export async function searchCarrefour(q: string, lang: Lang): Promise<StoreProduct[]> {
  return parseCarrefour(await fetchText(carrefourSearchUrl(q, lang)), lang);
}
