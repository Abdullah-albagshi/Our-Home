import { sizeOf } from "./carrefour";
import type { StoreProduct } from "./types";
import { fetchText, toNumber } from "./util";

/**
 * Al Amer Markets (Al Ahsa) runs a server-rendered shop at shop.alamer-market.com. Its search
 * page lists 18 product cards per page, each with the name, product link, image and price.
 * The search matches inside words (بيض also finds ابيض), so results are ranked afterwards.
 */
const BASE = "https://shop.alamer-market.com";
export const alamerSearchUrl = (q: string, page = 1) =>
  `${BASE}/search?select=&q=${encodeURIComponent(q)}${page > 1 ? `&page=${page}` : ""}`;

function decode(s: string) {
  return s
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseAlamer(html: string): StoreProduct[] {
  const out: StoreProduct[] = [];
  for (const card of html.split('<li class="product card">').slice(1)) {
    const id = card.match(/\/products\/(\d+)/)?.[1];
    const rawName = card.match(/<h3 class="p-name">([^<]*)/)?.[1];
    const price = toNumber(card.match(/class="pricenum"\s*>\s*([\d.]+)/)?.[1]);
    if (!id || !rawName || price == null || price <= 0) continue;
    const name = decode(rawName);
    const image = card.match(/src="(https:\/\/shop\.alamer-market\.com\/storage\/images\/products\/[^"?]+)/)?.[1];
    out.push({
      store: "alamer",
      id,
      name,
      // "30'ح" is their short form for 30 pieces.
      size: sizeOf(name.replace(/(\d+)\s*'\s*ح/g, "$1 حبة")),
      price,
      inStock: !/نفذت|غير متوفر|out of stock/i.test(card),
      url: `${BASE}/products/${id}`,
      image,
      barcode: image?.match(/\/(\d{8,14})\.\w+$/)?.[1],
    });
  }
  return out;
}

export async function searchAlamer(q: string): Promise<StoreProduct[]> {
  // Two pages, since the shop's own order is not by relevance.
  const pages = await Promise.all([1, 2].map((p) => fetchText(alamerSearchUrl(q, p))));
  const seen = new Set<string>();
  return pages.flatMap(parseAlamer).filter((p) => !seen.has(p.id) && !!seen.add(p.id));
}
