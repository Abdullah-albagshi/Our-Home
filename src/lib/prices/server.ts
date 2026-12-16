import { cacheLife } from "next/cache";
import { catalogForSearch } from "../grocery-catalog";
import { searchDanube } from "./danube";
import { rankProducts } from "./match";
import { searchPanda } from "./panda";
import { fetchTamimiProduct } from "./tamimi";
import type { Lang, StoreId, StoreProduct, StoreResult } from "./types";

const SEARCHERS: Partial<Record<StoreId, (q: string, lang: Lang) => Promise<StoreProduct[]>>> = {
  panda: searchPanda,
  danube: searchDanube,
};

export const SEARCH_STORES = Object.keys(SEARCHERS) as StoreId[];

/** One store's search, cached for a few hours so we ask each store politely rarely. */
async function cachedSearch(store: StoreId, q: string, lang: Lang): Promise<StoreProduct[]> {
  "use cache";
  cacheLife("hours");
  // A thrown error is not cached, so a blocked or failed request is retried next time.
  return SEARCHERS[store]!(q, lang);
}

export async function searchStores(q: string, lang: Lang, stores = SEARCH_STORES): Promise<StoreResult[]> {
  const query = q.trim().slice(0, 80);
  // When the search is a known grocery, use its exclusions and usual size to drop look-alikes.
  const item = catalogForSearch(query);
  const opts = { exclude: item?.exclude, size: item?.size };
  return Promise.all(
    stores
      .filter((s) => SEARCHERS[s])
      .map(async (store): Promise<StoreResult> => {
        try {
          const products = rankProducts(query, await cachedSearch(store, query, lang), opts).slice(0, 12);
          return { store, ok: true, products };
        } catch (e) {
          return { store, ok: false, products: [], error: e instanceof Error ? e.message : String(e) };
        }
      }),
  );
}

export async function tamimiProduct(url: string): Promise<StoreProduct | null> {
  "use cache";
  cacheLife("hours");
  return fetchTamimiProduct(url);
}
