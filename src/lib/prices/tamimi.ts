import type { StoreProduct } from "./types";
import { fetchText, toNumber } from "./util";

/**
 * Tamimi's search runs in the browser through a third-party search service, so there is
 * no simple search to read. Each product page, though, is rendered on the server with the
 * price in `data-cnstrc-item-*` attributes. The user pastes a product link once per item.
 */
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
