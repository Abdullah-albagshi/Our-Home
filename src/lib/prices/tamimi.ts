import type { Lang, StoreProduct } from "./types";
import { fetchText, toNumber } from "./util";

/**
 * Tamimi's search runs through Constructor.io with the public browser key from its website,
 * priced for one Tamimi branch (V152). Names come back in English. Product pages are also
 * rendered on the server with the price in `data-cnstrc-item-*` attributes, for pasted links.
 */
const CNSTRC_KEY = "key_87HUpZO6lbVJRtwV";
const BRANCH = "V152";

export function tamimiSearchUrl(q: string): string {
  const p = new URLSearchParams({ key: CNSTRC_KEY, section: "Products", num_results_per_page: "30", us: BRANCH });
  for (const f of ["price", "net_price", "in_stock"]) p.append("fmt_options[hidden_fields]", `${f}.${BRANCH}`);
  return `https://ac.cnstrc.com/search/${encodeURIComponent(q)}?${p}`;
}

interface CnstrcResult {
  value: string;
  data: {
    id: string;
    url?: string;
    brand?: string;
    variant?: string;
    image_url?: string;
    barcode?: string | number;
    price?: Record<string, number>;
    net_price?: Record<string, number>;
    in_stock?: Record<string, boolean>;
  };
}

export function parseTamimiSearch(json: string): StoreProduct[] {
  const results = (JSON.parse(json)?.response?.results ?? []) as CnstrcResult[];
  const out: StoreProduct[] = [];
  for (const { value, data: d } of results) {
    const regular = d.price?.[BRANCH];
    const price = d.net_price?.[BRANCH] ?? regular;
    if (price == null || price <= 0) continue;
    out.push({
      store: "tamimi",
      id: d.id,
      name: value,
      brand: d.brand,
      size: d.variant,
      price,
      regularPrice: regular && regular > price ? regular : undefined,
      inStock: d.in_stock?.[BRANCH] !== false,
      url: d.url ?? "https://www.tamimimarkets.com",
      image: d.image_url,
      barcode: d.barcode ? String(d.barcode) : undefined,
    });
  }
  return out;
}

export async function searchTamimi(q: string, _lang: Lang, en?: string): Promise<StoreProduct[]> {
  return parseTamimiSearch(await fetchText(tamimiSearchUrl(en || q)));
}
export const isTamimiUrl = (u: string) => /^https:\/\/(www\.)?tamimimarkets\.com\/products\/[\w-]+$/.test(u);

function attr(html: string, name: string): string | undefined {
  const m = html.match(new RegExp(`${name}="([^"]*)"`));
  return m?.[1];
}

function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
}

export function parseTamimiProduct(html: string, url: string): StoreProduct | null {
  const id = attr(html, "data-cnstrc-item-id");
  const price = toNumber(attr(html, "data-cnstrc-item-price"));
  if (!id || price == null) return null;
  const title = html.match(/<title>([^<|]+)/)?.[1]?.trim();
  const name = decode(attr(html, "data-cnstrc-item-name") ?? title ?? id);
  const size = title?.includes(" - ") ? title.split(" - ").pop() : undefined;
  // The undiscounted price is the first ⃁ amount shown before the sale price, when there is one.
  const shown = [...html.matchAll(/⃁\s*(?:<!-- -->)?\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const regular = shown.find((n) => n > price);
  const image = html.match(/https:\/\/ecommedia\.tamimimarkets\.com\/[^"]+?\.(?:png|jpg|jpeg|webp)/)?.[0];
  return {
    store: "tamimi",
    id,
    name,
    size: size ? decode(size) : undefined,
    price,
    regularPrice: regular,
    inStock: true,
    url,
    image,
  };
}

export async function fetchTamimiProduct(url: string): Promise<StoreProduct | null> {
  if (!isTamimiUrl(url)) throw new Error("Not a Tamimi product link");
  return parseTamimiProduct(await fetchText(url), url);
}
