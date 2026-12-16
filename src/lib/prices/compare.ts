import type { StoreId } from "./types";

/** One grocery line and the chosen product's price at each store (null = not found there). */
export interface BasketLine {
  key: string;
  quantity: number;
  prices: Partial<Record<StoreId, number | null>>;
}

export interface StoreTotal {
  store: StoreId;
  total: number;
  found: number;
  missing: string[];
}

export interface SplitPlan {
  stores: [StoreId, StoreId];
  total: number;
  /** Which store each line should be bought from. */
  assign: Record<string, StoreId>;
  missing: string[];
}

export function storeTotals(lines: BasketLine[], stores: StoreId[]): StoreTotal[] {
  return stores.map((store) => {
    let total = 0;
    const missing: string[] = [];
    for (const l of lines) {
      const p = l.prices[store];
      if (p == null) missing.push(l.key);
      else total += p * l.quantity;
    }
    return { store, total: round(total), found: lines.length - missing.length, missing };
  });
}

/**
 * Cheapest single store: the one that has the most items, then the lowest total.
 * Comparing totals only makes sense between stores that cover the same items.
 */
export function cheapestStore(totals: StoreTotal[]): StoreTotal | null {
  const usable = totals.filter((t) => t.found > 0);
  if (!usable.length) return null;
  return usable.sort((a, b) => b.found - a.found || a.total - b.total)[0];
}

/** Best pair of stores when each item is bought wherever it is cheaper. */
export function bestSplit(lines: BasketLine[], stores: StoreId[]): SplitPlan | null {
  let best: SplitPlan | null = null;
  for (let i = 0; i < stores.length; i++) {
    for (let j = i + 1; j < stores.length; j++) {
      const pair: [StoreId, StoreId] = [stores[i], stores[j]];
      let total = 0;
      const assign: Record<string, StoreId> = {};
      const missing: string[] = [];
      for (const l of lines) {
        const options = pair
          .map((s) => ({ s, p: l.prices[s] }))
          .filter((o): o is { s: StoreId; p: number } => o.p != null)
          .sort((a, b) => a.p - b.p);
        if (!options.length) missing.push(l.key);
        else {
          assign[l.key] = options[0].s;
          total += options[0].p * l.quantity;
        }
      }
      // A split must actually use both stores to be worth the second trip.
      const used = new Set(Object.values(assign));
      if (used.size < 2) continue;
      const plan = { stores: pair, total: round(total), assign, missing };
      if (!best || plan.missing.length < best.missing.length || (plan.missing.length === best.missing.length && plan.total < best.total))
        best = plan;
    }
  }
  return best;
}

const round = (n: number) => Math.round(n * 100) / 100;
