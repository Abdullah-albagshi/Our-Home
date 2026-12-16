import type { Lang, StoreProduct } from "./types";
import { fetchText, nextFlightPayload, sliceJson, toNumber } from "./util";

/**
 * Panda (panda.sa) is a Next.js site. Its search page embeds the full product list,
 * with prices and barcodes, in the page's server component payload. No login needed.
 */
interface PandaVariety {
  id: number;
  price: string;
  undiscounted_price?: string;
  size?: string;
  unit?: string;
  barcode?: string;
  availability?: number;
  imageURL?: string;
}
interface PandaProduct {
  id: number;
  name: string;
  brand?: { name?: string } | null;
  varieties?: PandaVariety[];
}

export const pandaSearchUrl = (q: string, lang: Lang) =>
  `https://panda.sa/${lang}/plp?search_key=${encodeURIComponent(q)}`;

export function parsePanda(html: string, lang: Lang): StoreProduct[] {
  const payload = nextFlightPayload(html) || html.replace(/\\"/g, '"');
  const at = payload.indexOf('"products":[');
  if (at < 0) return [];
  const json = sliceJson(payload, at + '"products":'.length);
  if (!json) return [];
  const list = JSON.parse(json) as PandaProduct[];
  const out: StoreProduct[] = [];
  for (const p of list) {
    const v = p.varieties?.[0];
    const price = toNumber(v?.price);
    if (!v || price == null) continue;
    const regular = toNumber(v.undiscounted_price);
    out.push({
      store: "panda",
      id: String(v.id ?? p.id),
      name: p.name,
      brand: p.brand?.name ?? undefined,
      size: v.size ? `${v.size} ${v.unit ?? ""}`.trim() : undefined,
      price,
      regularPrice: regular && regular > price ? regular : undefined,
      inStock: v.availability !== 0,
      url: pandaSearchUrl(p.name, lang),
      image: v.imageURL,
      barcode: v.barcode || undefined,
    });
  }
  return out;
}

export async function searchPanda(q: string, lang: Lang): Promise<StoreProduct[]> {
  return parsePanda(await fetchText(pandaSearchUrl(q, lang)), lang);
}
