"use client";

import { ArrowLeft, ExternalLink, Loader2, Scale, ShoppingCart, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { matchCatalog } from "@/lib/grocery-catalog";
import { useFormat } from "@/lib/format";
import { usePriceSearches, usePicks, pickKey, resolvePrice, type ResolvedPrice } from "@/lib/prices/client";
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

  // Items still to buy. (Lists with a history keep bought items around; skip those too.)
  const items = useMemo(
    () => (groceries.data ?? []).filter((i) => !i.checked && !(i as { archived_at?: string | null }).archived_at),
    [groceries.data],
  );
  const searches = usePriceSearches(
    items.map((i) => i.name),
    locale,
  );

  const rows: Row[] = items.map((item, idx) => {
    const q = searches[idx];
    const results = q?.data?.results;
    const prices = Object.fromEntries(
      STORES.map((s) => [s.id, resolvePrice(picks[pickKey(item.name, s.id)], results?.find((r) => r.store === s.id))]),
    ) as Record<StoreId, ResolvedPrice>;
    return { item, qty: item.quantity && item.quantity > 0 ? item.quantity : 1, prices, results, loading: !!q?.isPending };
  });

  // Search stores always count; link and flyer stores count once the user has given a price there.
  const activeStores = STORES.filter(
    (s) => s.mode === "search" || rows.some((r) => r.prices[s.id].price != null),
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
  const failed = new Set(
    searches.flatMap((s) => s.data?.results.filter((r) => !r.ok).map((r) => r.store) ?? []),
  );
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
          <Button variant="ghost" size="sm" asChild>
            <Link href="/groceries">
              <ArrowLeft className="rtl:rotate-180" /> {t("compare.back")}
            </Link>
          </Button>
        }
      />

      {groceries.isPending ? (
        <LoadingState />
      ) : groceries.error ? (
        <ErrorState error={groceries.error} onRetry={groceries.refetch} />
      ) : !items.length ? (
        <EmptyState icon={ShoppingCart} title={t("compare.emptyTitle")} subtitle={t("compare.emptySubtitle")} />
      ) : (
        <div className="grid gap-4">
          <Card className="gap-3 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t("compare.totals")}</h2>
              {loading && (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> {t("compare.loading")}
                </span>
              )}
            </div>
            <ul className="grid gap-2">
              {[...totals]
                .sort((a, b) => b.found - a.found || a.total - b.total)
                .map((s) => (
                  <li
                    key={s.store}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-lg border px-3 py-2",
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
                      <span className="text-lg font-semibold tabular-nums">{fmt.money(s.total)}</span>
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

          <ul className="grid gap-2">
            {rows.map((row) => {
              const known = activeStores.map((s) => row.prices[s].price).filter((p): p is number => p != null);
              const min = known.length ? Math.min(...known) : null;
              return (
                <li key={row.item.id} className="rounded-lg border bg-card px-3 py-2.5">
                  <p dir="auto" className="mb-2 truncate text-start font-medium">
                    {row.item.name}
                    {row.qty !== 1 && <span className="text-muted-foreground"> {t("compare.qty", { qty: row.qty })}</span>}
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {STORES.map((s) => {
                      const p = row.prices[s.id];
                      const cheapest = p.price != null && p.price === min && known.length > 1;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setPicking({ row, store: s.id })}
                          className={cn(
                            "flex min-w-24 shrink-0 flex-col items-start rounded-md border px-2.5 py-1.5 text-start text-xs transition-colors hover:bg-accent",
                            cheapest && "border-primary bg-primary/10",
                            !activeStores.includes(s.id) && "opacity-60",
                          )}
                        >
                          <StoreBadge store={s.id} />
                          {row.loading && s.mode === "search" && !p.price ? (
                            <Loader2 className="mt-1 size-3.5 animate-spin text-muted-foreground" />
                          ) : p.price != null ? (
                            <>
                              <span className="mt-0.5 text-sm font-semibold tabular-nums">{fmt.money(p.price * row.qty)}</span>
                              {p.product?.regularPrice && (
                                <span className="text-muted-foreground line-through tabular-nums">
                                  {fmt.money(p.product.regularPrice * row.qty)}
                                </span>
                              )}
                              {p.source && <span className="text-muted-foreground">{t(`compare.${p.source}`)}</span>}
                            </>
                          ) : (
                            <span className="mt-0.5 text-muted-foreground">
                              {picks[pickKey(row.item.name, s.id)]?.kind === "none"
                                ? t("compare.notSold")
                                : s.mode === "search"
                                  ? t("compare.notFound")
                                  : "+"}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>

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

