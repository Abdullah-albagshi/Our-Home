"use client";

import { ArrowLeft, Check, ExternalLink, ListChecks, Loader2, Scale, ShoppingCart, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { matchCatalog } from "@/lib/grocery-catalog";
import { useFormat } from "@/lib/format";
import { useCompareSkip, usePriceSearches, usePicks, pickKey, resolvePrice, type ResolvedPrice } from "@/lib/prices/client";
import { bestSplit, cheapestStore, storeTotals, type BasketLine } from "@/lib/prices/compare";
import { STORES, storeInfo, type StoreId } from "@/lib/prices/types";
import { useGroceries } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PickDialog } from "./pick-dialog";
import { StoreBadge, type Row } from "./shared";

export function ComparePage() {
  const { t, i18n } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const fmt = useFormat();
  const groceries = useGroceries();
  const picks = usePicks((s) => s.picks);
  const [picking, setPicking] = useState<{ row: Row; store: StoreId } | null>(null);

  // Items still to buy (the list query already leaves out archived ones).
  const allItems = useMemo(() => (groceries.data ?? []).filter((i) => !i.checked), [groceries.data]);
  const skip = useCompareSkip((s) => s.skip);
  const toggleItem = useCompareSkip((s) => s.toggle);
  const setSkipped = useCompareSkip((s) => s.set);
  // Only the chosen items are searched and totalled.
  const items = useMemo(() => allItems.filter((i) => !skip[i.id]), [allItems, skip]);
  const searches = usePriceSearches(
    items.map((i) => i.name),
    locale,
  );

  const rows: Row[] = items.map((item, idx) => {
    const q = searches[idx];
    const results = q?.data?.results;
    const prices = Object.fromEntries(
      STORES.map((s) => [s.id, resolvePrice(picks[pickKey(item.name, s.id)], results?.find((r) => r.store === s.id), item.name)]),
    ) as Record<StoreId, ResolvedPrice>;
    return { item, qty: item.quantity && item.quantity > 0 ? item.quantity : 1, prices, results, loading: !!q?.isPending };
  });

  // Search stores always count; link and flyer stores count once the user has given a price there.
  const failed = new Set(
    searches.flatMap((s) => s.data?.results.filter((r) => !r.ok).map((r) => r.store) ?? []),
  );
  const activeStores = STORES.filter(
    (s) =>
      (s.mode === "search" && !failed.has(s.id)) || rows.some((r) => r.prices[s.id].price != null),
  ).map((s) => s.id);
  const lines: BasketLine[] = rows.map((r) => ({
    key: r.item.id,
    quantity: r.qty,
    prices: Object.fromEntries(activeStores.map((s) => [s, r.prices[s].price])),
  }));
  const totals = storeTotals(lines, activeStores);
  const best = cheapestStore(totals);
  const split = bestSplit(lines, activeStores);
  const loading = searches.some((s) => s.isPending);
  const estimate = rows.reduce((sum, r) => sum + (matchCatalog(r.item.name)?.price ?? 0) * r.qty, 0);
  const comparable = best ? totals.filter((x) => x.found === best.found) : [];
  const worst = comparable.length > 1 ? Math.max(...comparable.map((x) => x.total)) : null;
  const storeName = (id: StoreId) => (i18n.language === "ar" ? storeInfo(id).name.ar : storeInfo(id).name.en);

  return (
    <>
      <PageHeader
        title={t("compare.title")}
        subtitle={t("compare.subtitle")}
        action={
          <Button variant="ghost" size="icon" asChild aria-label={t("compare.back")}>
            <Link href="/groceries">
              <ArrowLeft className="rtl:rotate-180" />
            </Link>
          </Button>
        }
      />

      {groceries.isPending ? (
        <LoadingState />
      ) : groceries.error ? (
        <ErrorState error={groceries.error} onRetry={groceries.refetch} />
      ) : !allItems.length ? (
        <EmptyState icon={ShoppingCart} title={t("compare.emptyTitle")} subtitle={t("compare.emptySubtitle")} />
      ) : (
        <div className="grid min-w-0 gap-4">
          <Card className="min-w-0 gap-2.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 font-semibold">
                <ListChecks className="size-4 text-primary" />
                {t("compare.chooseItems", { count: items.length, total: allItems.length })}
              </h2>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={items.length === allItems.length}
                  onClick={() => setSkipped(allItems.map((i) => i.id), false)}
                >
                  {t("compare.selectAll")}
                </Button>
                <Button variant="ghost" size="sm" disabled={!items.length} onClick={() => setSkipped(allItems.map((i) => i.id), true)}>
                  {t("compare.clearAll")}
                </Button>
              </div>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {allItems.map((item) => {
                const on = !skip[item.id];
                return (
                  <li key={item.id} className="min-w-0">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleItem(item.id)}
                      className={cn(
                        "flex h-9 max-w-[14rem] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                        on ? "border-primary bg-primary/10" : "bg-card text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded border",
                          on && "border-primary bg-primary text-primary-foreground",
                        )}
                      >
                        {on && <Check className="size-3" />}
                      </span>
                      <span dir="auto" className="truncate">
                        {item.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {!items.length ? (
            <p className="text-center text-sm text-muted-foreground">{t("compare.pickSome")}</p>
          ) : (
            <>
              <Card className="min-w-0 gap-3 p-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{t("compare.totals")}</h2>
                  {loading && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> {t("compare.loading")}
                    </span>
                  )}
                </div>
                <ul className="grid gap-2">
                  {totals
                    .filter((s) => s.found > 0)
                    .sort((a, b) => b.found - a.found || a.total - b.total)
                    .map((s) => (
                      <li
                        key={s.store}
                        className={cn(
                          "flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5",
                          best?.store === s.store && "border-primary bg-primary/5",
                        )}
                      >
                        <div className="min-w-0">
                          <StoreBadge store={s.store} />
                          <p className="text-xs text-muted-foreground">
                            {s.missing.length ? t("compare.missing", { count: s.missing.length }) : t("compare.allFound")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {best?.store === s.store && <Trophy className="size-4 text-primary" />}
                          <span className="font-semibold tabular-nums">{fmt.money(s.total)}</span>
                        </div>
                      </li>
                    ))}
                </ul>
                {best && !loading && (
                  <div className="grid gap-1 text-sm">
                    <p className="flex items-center gap-1.5 font-medium">
                      <Trophy className="size-4 text-primary" /> {t("compare.cheapest", { store: storeName(best.store) })}
                      {worst != null && worst > best.total && (
                        <span className="font-normal text-muted-foreground">
                          · {t("compare.save", { amount: fmt.money(worst - best.total) })}
                        </span>
                      )}
                    </p>
                    {split && split.missing.length <= best.missing.length && split.total < best.total && (
                      <p className="flex flex-wrap items-center gap-1.5">
                        <Scale className="size-4 text-primary" />
                        <span className="font-medium">
                          {t("compare.split", { a: storeName(split.stores[0]), b: storeName(split.stores[1]) })}
                        </span>
                        <span className="text-muted-foreground">{t("compare.splitTotal", { total: fmt.money(split.total) })}</span>
                      </p>
                    )}
                    {estimate > 0 && (
                      <p className="flex items-center gap-1.5 text-muted-foreground">
                        <Sparkles className="size-4" /> {t("compare.estimate", { total: fmt.money(estimate) })}
                      </p>
                    )}
                  </div>
                )}
                {[...failed].map((s) => (
                  <p key={s} className="text-xs text-warning">
                    {t("compare.storeFailed", { store: storeName(s) })}
                  </p>
                ))}
              </Card>

              <p className="text-xs text-muted-foreground">{t("compare.tapToPick")}</p>

              <ul className="grid min-w-0 gap-2">
                {rows.map((row) => {
                  const known = activeStores
                    .map((s) => ({ s, p: row.prices[s].price }))
                    .filter((x): x is { s: StoreId; p: number } => x.p != null);
                  const cheapestPrice = known.length ? Math.min(...known.map((x) => x.p)) : null;
                  const cheapestAt = known.find((x) => x.p === cheapestPrice)?.s;
                  return (
                    <li key={row.item.id} className="min-w-0 rounded-lg border bg-card p-2.5">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <p dir="auto" className="min-w-0 flex-1 truncate font-medium">
                          {row.item.name}
                          {row.qty !== 1 && <span className="text-muted-foreground"> {t("compare.qty", { qty: row.qty })}</span>}
                        </p>
                        {cheapestPrice != null && cheapestAt && (
                          <div className="shrink-0 text-end leading-tight">
                            <p className="font-semibold tabular-nums">{fmt.money(cheapestPrice * row.qty)}</p>
                            <StoreBadge store={cheapestAt} className="text-xs font-normal text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {STORES.map((s) => {
                          const p = row.prices[s.id];
                          const cheapest = p.price != null && p.price === cheapestPrice && known.length > 1;
                          const none = picks[pickKey(row.item.name, s.id)]?.kind === "none";
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setPicking({ row, store: s.id })}
                              className={cn(
                                "flex min-w-0 flex-col items-start gap-0.5 rounded-md border px-2 py-1.5 text-start text-[11px] leading-tight transition-colors hover:bg-accent",
                                cheapest && "border-primary bg-primary/10",
                                p.price == null && "border-dashed text-muted-foreground",
                              )}
                            >
                              <StoreBadge store={s.id} className="w-full truncate" />
                              {row.loading && s.mode === "search" && p.price == null ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : p.price != null ? (
                                <span className="flex w-full flex-wrap items-baseline gap-x-1">
                                  <span className="text-sm font-semibold tabular-nums text-foreground">{fmt.money(p.price * row.qty)}</span>
                                  {p.product?.regularPrice && (
                                    <span className="text-muted-foreground line-through tabular-nums">
                                      {fmt.money(p.product.regularPrice * row.qty)}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span>{none ? t("compare.notSold") : s.mode === "search" ? t("compare.notFound") : t("compare.addPrice")}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <section className="grid gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">{t("compare.flyers")}</h2>
            <div className="flex flex-wrap gap-2">
              {STORES.filter((s) => s.mode === "flyer").map((s) => (
                <Button key={s.id} variant="secondary" size="sm" asChild>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    <StoreBadge store={s.id} /> <ExternalLink />
                  </a>
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("compare.disclaimer")}</p>
          </section>
        </div>
      )}

      {picking && (
        <PickDialog
          row={picking.row}
          store={picking.store}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}

