"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { matchCatalog, searchTermFor } from "../grocery-catalog";
import { closestToSize, normalizeText } from "./match";
import type { Lang, StoreId, StoreProduct, StoreResult } from "./types";

/**
 * What the user chose for an item at a store: a product, a price typed in (flyer stores),
 * or "not sold here". Saved on this device and keyed by the item's name, so "بيض" keeps
 * its choices the next time it's added to the list.
 */
export type Pick =
  | { kind: "product"; product: StoreProduct; savedAt: string }
  | { kind: "manual"; price: number; savedAt: string }
  | { kind: "none" };

interface PicksState {
  picks: Record<string, Pick>;
  setPick: (item: string, store: StoreId, pick: Pick | null) => void;
}

export const pickKey = (item: string, store: StoreId) => `${normalizeText(item)}|${store}`;

export const usePicks = create<PicksState>()(
  persist(
    (set) => ({
      picks: {},
      setPick: (item, store, pick) =>
        set((s) => {
          const picks = { ...s.picks };
          if (pick) picks[pickKey(item, store)] = pick;
          else delete picks[pickKey(item, store)];
          return { picks };
        }),
    }),
    { name: "price-picks" },
  ),
);

/** Grocery items left out of Compare on this device (by item id). New items are included. */
interface SkipState {
  skip: Record<string, true>;
  toggle: (id: string) => void;
  set: (ids: string[], skipped: boolean) => void;
}

export const useCompareSkip = create<SkipState>()(
  persist(
    (set) => ({
      skip: {},
      toggle: (id) =>
        set((s) => {
          const skip = { ...s.skip };
          if (skip[id]) delete skip[id];
          else skip[id] = true;
          return { skip };
        }),
      set: (ids, skipped) =>
        set((s) => {
          const skip = { ...s.skip };
          for (const id of ids) {
            if (skipped) skip[id] = true;
            else delete skip[id];
          }
          return { skip };
        }),
    }),
    { name: "compare-skip" },
  ),
);

export interface PriceSearch {
  q: string;
  results: StoreResult[];
  fetchedAt: string;
}

async function fetchPrices(q: string, lang: Lang): Promise<PriceSearch> {
  const res = await fetch(`/api/prices?q=${encodeURIComponent(q)}&lang=${lang}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const priceQuery = (name: string, lang: Lang) => {
  const q = searchTermFor(name, lang);
  return {
    queryKey: ["prices", q, lang] as const,
    queryFn: () => fetchPrices(q, lang),
    staleTime: 60 * 60_000,
    gcTime: 6 * 60 * 60_000,
    retry: 1,
  };
};

export function usePriceSearch(name: string, lang: Lang, enabled = true) {
  return useQuery({ ...priceQuery(name, lang), enabled });
}

export function usePriceSearches(names: string[], lang: Lang) {
  return useQueries({ queries: names.map((n) => priceQuery(n, lang)) });
}

export async function fetchTamimiLink(url: string): Promise<StoreProduct> {
  const res = await fetch(`/api/prices?url=${encodeURIComponent(url)}`);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body.product;
}

export type PriceSource = "picked" | "auto" | "saved" | "manual";

export interface ResolvedPrice {
  price: number | null;
  product?: StoreProduct;
  source?: PriceSource;
}

/**
 * The price to use for an item at a store: the user's pick (refreshed from today's search
 * when the same product shows up), else the best search match, else nothing.
 */
export function resolvePrice(pick: Pick | undefined, result: StoreResult | undefined, itemName = ""): ResolvedPrice {
  if (pick?.kind === "none") return { price: null };
  if (pick?.kind === "manual") return { price: pick.price, source: "manual" };
  if (pick?.kind === "product") {
    const live = result?.products.find((p) => p.id === pick.product.id);
    return live ? { price: live.price, product: live, source: "picked" } : { price: pick.product.price, product: pick.product, source: "saved" };
  }
  const best = result && closestToSize(result.products, matchCatalog(itemName)?.size);
  return best ? { price: best.price, product: best, source: "auto" } : { price: null };
}
