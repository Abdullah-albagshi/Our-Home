import type { Lang, StoreProduct } from "./types";
import { fetchText, latinDigits, toNumber, words } from "./util";

/**
 * Danube (danube.sa) runs on Spree, whose product API answers without a login.
 * `name_start` finds products whose name begins with the search (best for plain items like
 * "بيض"), and `name_cont_all` finds every word anywhere in the name. We ask both and merge.
 * Prices are for the site's default store (Jeddah). The API rate-limits bursts with a
 * "Retry later." reply, so results are cached and requests kept few.
 */
interface DanubeProduct {
  id: number;
  slug: string;
  name: string;
  full_name?: string;
  full_name_en?: string;
  brand?: string;
  brand_en?: string;
  price: string;
  original_price?: string;
  in_stock?: boolean;
  pack_size?: string;
  pack_unit?: string;
  master?: { sku?: string; images?: { small_url?: string; product_url?: string }[] };
}

export function danubeApiUrl(q: string, mode: "start" | "all" = "all", perPage = 30) {
  const params = new URLSearchParams({ per_page: String(perPage) });
  if (mode === "start") params.set("q[name_start]", q.trim());
  else for (const w of words(q)) params.append("q[name_cont_all][]", w);
  return `https://danube.sa/api/products?${params}`;
}

export function parseDanube(json: string, lang: Lang): StoreProduct[] {
  if (!json.trimStart().startsWith("{")) throw new Error(json.slice(0, 40).trim() || "Unexpected reply");
  const data = JSON.parse(json) as { products?: DanubeProduct[] };
  return (data.products ?? []).flatMap((p) => {
    const price = toNumber(p.price);
    if (price == null) return [];
    const regular = toNumber(p.original_price);
    const name = lang === "en" ? p.full_name_en || p.full_name || p.name : p.full_name || p.name;
    const img = p.master?.images?.[0];
    return [
      {
        store: "danube" as const,
        id: String(p.id),
        name,
        brand: (lang === "en" ? p.brand_en : p.brand) || undefined,
        size: p.pack_size ? latinDigits(`${p.pack_size} ${p.pack_unit ?? ""}`).trim() : undefined,
        price,
        regularPrice: regular && regular > price ? regular : undefined,
        inStock: p.in_stock !== false,
        url: `https://danube.sa/${lang}/products/${p.slug}`,
        image: img?.small_url || img?.product_url,
      },
    ];
  });
}

export async function searchDanube(q: string, lang: Lang): Promise<StoreProduct[]> {
  const get = (mode: "start" | "all") =>
    fetchText(danubeApiUrl(q, mode), { headers: { Accept: "application/json" } }).then((j) => parseDanube(j, lang));
  const [start, all] = await Promise.all([get("start"), get("all")]);
  const seen = new Set<string>();
  return [...start, ...all].filter((p) => !seen.has(p.id) && seen.add(p.id));
}
