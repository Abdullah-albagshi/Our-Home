import { cacheLife } from "next/cache";
import { catalogForSearch } from "../grocery-catalog";
import { searchCarrefour } from "./carrefour";
import { searchDanube } from "./danube";
import { searchLulu } from "./lulu";
import { rankProducts } from "./match";
import { searchPanda } from "./panda";
import { fetchTamimiProduct, searchTamimi } from "./tamimi";
import type { Lang, StoreId, StoreProduct, StoreResult } from "./types";

/** `en` is the catalog's English search term, for stores that search better in English. */
type Searcher = (q: string, lang: Lang, en?: string) => Promise<StoreProduct[]>;

const SEARCHERS: Partial<Record<StoreId, Searcher>> = {
  panda: searchPanda,
  danube: searchDanube,
  tamimi: searchTamimi,
  lulu: searchLulu,
  carrefour: searchCarrefour,
};

/** Stores whose product names are English whatever the app's language. */
const ENGLISH_NAMES = new Set<StoreId>(["tamimi"]);

export const SEARCH_STORES = Object.keys(SEARCHERS) as StoreId[];

/** One store's search, cached for a few hours so we ask each store politely rarely. */
async function cachedSearch(store: StoreId, q: string, lang: Lang, en?: string): Promise<StoreProduct[]> {
  "use cache";
  cacheLife("hours");
  // A thrown error is not cached, so a blocked or failed request is retried next time.
  return SEARCHERS[store]!(q, lang, en);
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
          const found = await cachedSearch(store, query, lang, item?.search.en);
          let products: StoreProduct[];
          if (!ENGLISH_NAMES.has(store)) products = rankProducts(query, found, opts);
          // English names: rank by the catalog's English term, or keep the store's own order.
          else products = item ? rankProducts(item.search.en, found, { size: item.size, exclude: item.exclude }) : found;
          products = products.slice(0, 12);
          return { store, ok: true, products };
        } catch (e) {
          return { store, ok: false, products: [], error: e instanceof Error ? e.message : String(e) };
        }
      }),
  );
}

export async function debugSearch(store: StoreId, q: string, lang: Lang) {
  try {
    return { n: (await SEARCHERS[store]!(q, lang)).length };
  } catch (e) {
    return { error: String(e), cause: String((e as { cause?: unknown }).cause ?? "") };
  }
}

export async function tamimiProduct(url: string): Promise<StoreProduct | null> {
  "use cache";
  cacheLife("hours");
  return fetchTamimiProduct(url);
}
