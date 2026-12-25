"use client";

import { ArrowDownWideNarrow, ExternalLink, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/lib/format";
import { usePriceSearch } from "@/lib/prices/client";
import { SHOP_LINKS, STORES, type StoreId, type StoreProduct } from "@/lib/prices/types";
import { useAddGrocery } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { StoreBadge } from "./shared";

type Sort = "price" | "match";

/** Search every live store for anything, not only what's on the grocery list. */
export function FreeSearch() {
  const { t, i18n } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const fmt = useFormat();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("price");
  const [only, setOnly] = useState<StoreId | null>(null);

  // Search a moment after typing stops, so each letter doesn't hit every store.
  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 600);
    return () => clearTimeout(id);
  }, [text]);

  const enabled = q.length >= 2;
  const search = usePriceSearch(q, locale, enabled);
  const results = enabled ? search.data?.results : undefined;
  const failed = results?.filter((r) => !r.ok).map((r) => r.store) ?? [];

  // Each store's results arrive ranked best match first; keep that order as the "match" rank.
  const all = useMemo(() => {
    const list: { p: StoreProduct; rank: number }[] = [];
    for (const r of results ?? []) r.products.forEach((p, i) => list.push({ p, rank: i }));
    return list;
  }, [results]);
  const counts = useMemo(() => {
    const c = new Map<StoreId, number>();
    for (const { p } of all) c.set(p.store, (c.get(p.store) ?? 0) + 1);
    return c;
  }, [all]);
  const shown = all
    .filter((x) => !only || x.p.store === only)
    .sort((a, b) =>
      sort === "price"
        ? Number(b.p.inStock) - Number(a.p.inStock) || a.p.price - b.p.price
        : a.rank - b.rank || a.p.price - b.p.price,
    )
    .slice(0, 30)
    .map((x) => x.p);
  const cheapest = shown.length ? Math.min(...shown.filter((p) => p.inStock).map((p) => p.price)) : null;

  const add = useAddGrocery();
  const addToList = () =>
    add.mutate(
      { name: q, quantity: 1 },
      { onSuccess: () => toast.success(t("compare.free.added", { item: q })) },
    );

  const shopName = (n: { en: string; ar: string }) => (i18n.language === "ar" ? n.ar : n.en);

  return (
    <Card className="min-w-0 gap-3 p-3">
      <div className="grid gap-1">
        <h2 className="flex items-center gap-1.5 font-semibold">
          <Search className="size-4 text-primary" />
          {t("compare.free.title")}
        </h2>
        <p className="text-xs text-muted-foreground">{t("compare.free.subtitle")}</p>
      </div>

      <form
        role="search"
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("compare.free.placeholder")}
          aria-label={t("compare.free.title")}
          className="h-11 rounded-full ps-9 pe-10 [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button
            type="button"
            aria-label={t("common.cancel")}
            onClick={() => {
              setText("");
              setQ("");
              setOnly(null);
            }}
            className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
          >
            <X className="size-4" />
          </button>
        )}
      </form>

      {!enabled ? null : search.isPending ? (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {t("compare.loading")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip on={!only} onClick={() => setOnly(null)}>
              {t("compare.free.allStores", { count: all.length })}
            </Chip>
            {STORES.filter((s) => counts.get(s.id)).map((s) => (
              <Chip key={s.id} on={only === s.id} onClick={() => setOnly(only === s.id ? null : s.id)}>
                <StoreBadge store={s.id} /> <span className="text-muted-foreground tabular-nums">{counts.get(s.id)}</span>
              </Chip>
            ))}
            <button
              type="button"
              onClick={() => setSort(sort === "price" ? "match" : "price")}
              className="ms-auto flex h-8 items-center gap-1 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-accent"
            >
              {sort === "price" ? <ArrowDownWideNarrow className="size-3.5" /> : <Sparkles className="size-3.5" />}
              {sort === "price" ? t("compare.free.byPrice") : t("compare.free.byMatch")}
            </button>
          </div>

          {shown.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {shown.map((p) => (
                <li key={`${p.store}-${p.id}`} className="min-w-0">
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      "flex h-full min-w-0 items-center gap-3 rounded-xl border bg-card p-2 transition-colors hover:bg-accent",
                      p.inStock && p.price === cheapest && "border-primary bg-primary/5",
                      !p.inStock && "opacity-60",
                    )}
                  >
                    {p.image ? (
                      // Store images come from many hosts; a plain img avoids configuring each one.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="size-14 shrink-0 rounded-lg bg-white object-contain p-0.5" loading="lazy" />
                    ) : (
                      <div className="size-14 shrink-0 rounded-lg bg-muted" />
                    )}
                    <div className="min-w-0 flex-1 text-sm leading-snug">
                      <p dir="auto" className="line-clamp-2">
                        {p.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <StoreBadge store={p.store} className="font-normal" />
                        {!p.inStock && <span>· {t("compare.outOfStock")}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end leading-tight">
                      {p.inStock && p.price === cheapest && (
                        <span className="mb-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
                          {t("compare.free.cheapest")}
                        </span>
                      )}
                      <span className="font-semibold tabular-nums">{fmt.money(p.price)}</span>
                      {p.regularPrice && (
                        <span className="text-xs text-muted-foreground line-through tabular-nums">{fmt.money(p.regularPrice)}</span>
                      )}
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-1 text-sm text-muted-foreground">{t("compare.free.none")}</p>
          )}

          {failed.map((s) => (
            <p key={s} className="text-xs text-warning">
              {t("compare.free.storeFailed", { store: shopName(STORES.find((x) => x.id === s)!.name) })}
            </p>
          ))}

          <div className="grid gap-1.5 border-t pt-2.5">
            <p className="text-xs text-muted-foreground">{t("compare.free.alsoIn")}</p>
            <div className="flex flex-wrap gap-2">
              {SHOP_LINKS.map((s) => (
                <Button key={s.id} variant="secondary" size="sm" asChild>
                  <a href={s.search(q, locale)} target="_blank" rel="noreferrer">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                    {shopName(s.name)}
                    <ExternalLink />
                  </a>
                </Button>
              ))}
              <Button variant="outline" size="sm" disabled={add.isPending} onClick={addToList}>
                {add.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
                {t("compare.free.addToList")}
              </Button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs transition-colors",
        on ? "border-primary bg-primary/10" : "bg-card text-muted-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
