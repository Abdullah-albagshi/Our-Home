"use client";

import { Check, MapPin, Receipt, Search, ShoppingCart, SlidersHorizontal, Store, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFormat } from "@/lib/format";
import { groupByMonth, inRange, localDay, PERIOD_PRESETS, presetRange, type PeriodPreset } from "@/lib/history";
import { useGroceryHistory, useHousehold, useMemberNames, usePurchases } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import type { GroceryItem, Purchase } from "@/lib/types";
import { cn, mapsUrl } from "@/lib/utils";

type Kind = "groceries" | "purchases";

/** The day an item was bought (falls back to when it was added). */
const groceryDay = (i: GroceryItem) => localDay(i.checked_at ?? i.created_at);

interface Filters {
  preset: PeriodPreset;
  from: string;
  to: string;
  query: string;
  store: string;
  category: string;
  member: string;
  min: string;
  max: string;
  location: string;
}

const EMPTY: Filters = { preset: "thisMonth", from: "", to: "", query: "", store: "", category: "", member: "", min: "", max: "", location: "" };

/** Parses a price filter, accepting Arabic-Indic digits and the Arabic decimal mark. */
function num(v: string): number | null {
  const s = v
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٫,]/g, ".")
    .trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Native select styled like the shadcn inputs (16px so iPhone doesn't zoom). */
function Select({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  options: { value: string; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select
        className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-base dark:bg-input/30"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t("history.any")}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function HistoryPage() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const fmt = useFormat();
  const household = useHousehold();
  const names = useMemberNames();
  const groceries = useGroceryHistory();
  const purchases = usePurchases();

  const [kind, setKind] = useState<Kind>("groceries");
  const [f, setF] = useState<Filters>(EMPTY);
  const [showMore, setShowMore] = useState(false);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const range = useMemo(
    () => presetRange(f.preset, undefined, { from: f.from || null, to: f.to || null }),
    [f.preset, f.from, f.to],
  );
  const min = num(f.min);
  const max = num(f.max);
  const q = f.query.trim().toLowerCase();
  const loc = f.location.trim().toLowerCase();

  const groceryDate = groceryDay; // module-level, stable
  const groceryRows = useMemo(
    () =>
      (groceries.data ?? []).filter((i) => {
        if (!inRange(groceryDay(i), range)) return false;
        if (q && ![i.name, i.note, i.category].some((v) => v?.toLowerCase().includes(q))) return false;
        if (f.member && i.checked_by !== f.member && i.added_by !== f.member) return false;
        if (min != null && (i.price == null || i.price < min)) return false;
        if (max != null && (i.price == null || i.price > max)) return false;
        return true;
      }),
    [groceries.data, range, q, f.member, min, max],
  );

  const purchaseRows = useMemo(
    () =>
      (purchases.data ?? []).filter((p) => {
        if (!inRange(p.purchased_on, range)) return false;
        if (q && ![p.title, p.store, p.category, p.notes, p.location_name].some((v) => v?.toLowerCase().includes(q))) return false;
        if (loc && !p.location_name?.toLowerCase().includes(loc)) return false;
        if (f.store && p.store !== f.store) return false;
        if (f.category && p.category !== f.category) return false;
        if (f.member && p.created_by !== f.member) return false;
        if (min != null && p.amount < min) return false;
        if (max != null && p.amount > max) return false;
        return true;
      }),
    [purchases.data, range, q, loc, f.store, f.category, f.member, min, max],
  );

  const distinct = (values: (string | null)[]) =>
    [...new Set(values.filter((v): v is string => !!v?.trim()))].sort((a, b) => a.localeCompare(b, locale)).map((v) => ({ value: v, label: v }));
  const stores = useMemo(() => distinct((purchases.data ?? []).map((p) => p.store)), [purchases.data, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const categories = useMemo(() => distinct((purchases.data ?? []).map((p) => p.category)), [purchases.data, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const members = [...names].map(([value, label]) => ({ value, label }));

  const monthLabel = (ym: string) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA", { month: "long", year: "numeric" }).format(
      new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1),
    );

  const active = kind === "groceries" ? groceries : purchases;
  const count = kind === "groceries" ? groceryRows.length : purchaseRows.length;
  const total =
    kind === "groceries"
      ? groceryRows.reduce((s, i) => s + (i.price ?? 0), 0)
      : purchaseRows.reduce((s, p) => s + p.amount, 0);
  const extraFilters = [f.store, f.category, f.member, f.min, f.max, kind === "purchases" ? f.location : ""].filter(Boolean).length;

  return (
    <>
      <PageHeader back="/more" title={t("tabs.history")} />

      <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)} className="mb-3">
        <TabsList className="w-full">
          <TabsTrigger value="groceries">
            <ShoppingCart /> {t("tabs.groceries")}
          </TabsTrigger>
          <TabsTrigger value="purchases">
            <Receipt /> {t("tabs.purchases")}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Period presets */}
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {PERIOD_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => set("preset", p)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
              f.preset === p ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
            )}
          >
            {t(`history.period.${p}`)}
          </button>
        ))}
      </div>
      {f.preset === "custom" && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">{t("history.from")}</span>
            <Input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set("from", e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">{t("history.to")}</span>
            <Input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set("to", e.target.value)} />
          </label>
        </div>
      )}

      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="ps-9" placeholder={t("common.search")} value={f.query} onChange={(e) => set("query", e.target.value)} />
        </div>
        <Button
          type="button"
          variant={showMore || extraFilters ? "secondary" : "outline"}
          className="h-10 shrink-0"
          aria-expanded={showMore}
          onClick={() => setShowMore((s) => !s)}
        >
          <SlidersHorizontal /> {t("history.filters")}
          {extraFilters > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{extraFilters}</span>}
        </Button>
      </div>

      {showMore && (
        <Card className="mb-3 grid gap-3 p-4">
          {kind === "purchases" && (
            <div className="grid grid-cols-2 gap-2">
              <Select label={t("purchase.store")} value={f.store} onChange={(v) => set("store", v)} options={stores} />
              <Select label={t("purchase.category")} value={f.category} onChange={(v) => set("category", v)} options={categories} />
              <label className="col-span-2 grid gap-1.5 text-sm">
                <span className="text-muted-foreground">{t("history.location")}</span>
                <Input value={f.location} placeholder={t("ph.location")} onChange={(e) => set("location", e.target.value)} />
              </label>
            </div>
          )}
          <Select
            label={kind === "groceries" ? t("history.boughtOrAddedBy") : t("history.addedBy")}
            value={f.member}
            onChange={(v) => set("member", v)}
            options={members}
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1.5 text-sm">
              <span className="text-muted-foreground">{t("history.minPrice")}</span>
              <Input inputMode="decimal" value={f.min} placeholder={t("ph.minPrice")} onChange={(e) => set("min", e.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="text-muted-foreground">{t("history.maxPrice")}</span>
              <Input inputMode="decimal" value={f.max} placeholder={t("ph.maxPrice")} onChange={(e) => set("max", e.target.value)} />
            </label>
          </div>
          <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => setF({ ...EMPTY, preset: f.preset, from: f.from, to: f.to, query: f.query })}>
            <X /> {t("history.clearFilters")}
          </Button>
        </Card>
      )}

      <Card className="mb-4 flex-row items-end justify-between gap-2 bg-primary/15 p-4">
        <div>
          <p className="text-sm text-muted-foreground">{t("history.results", { count })}</p>
          <p className="text-2xl font-semibold tabular-nums">{fmt.money(total, household.currency)}</p>
        </div>
        {kind === "groceries" && count > 0 && (
          <p className="text-end text-xs text-muted-foreground">
            {t("history.priced", { count: groceryRows.filter((i) => i.price != null).length, total: count })}
          </p>
        )}
      </Card>

      {active.isPending ? (
        <LoadingState />
      ) : active.error ? (
        <ErrorState error={active.error} onRetry={() => active.refetch()} />
      ) : count === 0 ? (
        <EmptyState
          icon={kind === "groceries" ? ShoppingCart : Receipt}
          title={t("history.emptyTitle")}
          subtitle={t("history.emptySubtitle")}
        />
      ) : kind === "groceries" ? (
        <MonthList
          groups={groupByMonth(groceryRows, groceryDate, (i) => i.price ?? 0)}
          monthLabel={monthLabel}
          money={(n) => fmt.money(n, household.currency)}
          render={groceryRow}
        />
      ) : (
        <MonthList
          groups={groupByMonth(purchaseRows, (p) => p.purchased_on, (p) => p.amount)}
          monthLabel={monthLabel}
          money={(n) => fmt.money(n, household.currency)}
          render={purchaseRow}
        />
      )}
    </>
  );

  function groceryRow(item: GroceryItem) {
    const date = fmt.date(groceryDate(item));
    const by = item.checked_by ? names.get(item.checked_by) : undefined;
    return (
      <li key={item.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
        <Check className="size-4 shrink-0 text-success" />
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate">
            {item.name}
            {item.quantity != null && <span className="text-muted-foreground"> ×{item.quantity}</span>}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {date}
            {by && ` · ${t("history.boughtBy", { name: by })}`}
          </p>
        </div>
        <p className={cn("whitespace-nowrap", item.price == null ? "text-sm text-muted-foreground" : "font-semibold")}>
          {item.price == null ? "—" : fmt.money(item.price, household.currency)}
        </p>
      </li>
    );
  }

  function purchaseRow(p: Purchase) {
    const date = fmt.date(p.purchased_on);
    return (
      <li key={p.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
        <div className="rounded-md bg-secondary p-2 text-primary">
          <Receipt className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p dir="auto" className="truncate font-medium">{p.title}</p>
          <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            {date}
            {p.store && (
              <>
                {" · "}
                <Store className="size-3" /> <span dir="auto">{p.store}</span>
              </>
            )}
            {p.category && <span dir="auto"> · {p.category}</span>}
            {p.location_name || p.latitude != null ? (
              <a
                href={mapsUrl(p.location_name, p.latitude, p.longitude) ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-primary"
              >
                {" · "}
                <MapPin className="size-3" /> <span dir="auto">{p.location_name ?? t("purchase.openInMaps")}</span>
              </a>
            ) : null}
          </p>
        </div>
        <p className="font-semibold whitespace-nowrap">{fmt.money(p.amount, p.currency)}</p>
      </li>
    );
  }
}

function MonthList<T>({
  groups,
  monthLabel,
  money,
  render,
}: {
  groups: { month: string; items: T[]; total: number }[];
  monthLabel: (ym: string) => string;
  money: (n: number) => string;
  render: (item: T) => React.ReactNode;
}) {
  return (
    <div className="grid gap-5">
      {groups.map((g) => (
        <section key={g.month} className="grid gap-2">
          <h2 className="flex items-center justify-between text-sm font-medium text-muted-foreground">
            <span>
              {monthLabel(g.month)} · {g.items.length}
            </span>
            <span className="text-foreground">{money(g.total)}</span>
          </h2>
          <ul className="grid gap-2">{g.items.map(render)}</ul>
        </section>
      ))}
    </div>
  );
}
