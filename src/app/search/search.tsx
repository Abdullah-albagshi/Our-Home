"use client";

import { CalendarClock, FileBadge, Receipt, Search, ShieldCheck, ShoppingCart, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, LoadingState } from "@/components/States";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/lib/format";
import { useBills, useDocuments, useMaintenance } from "@/lib/home-queries";
import { useGroceries, useGroceryHistory, usePurchases, useWarranties } from "@/lib/queries";
import { matches } from "@/lib/search";

interface Hit {
  id: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  href: string;
}

function Results() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const query = useDeferredValue(q);
  const groceries = useGroceries();
  const history = useGroceryHistory();
  const purchases = usePurchases();
  const warranties = useWarranties();
  const bills = useBills();
  const maintenance = useMaintenance();
  const documents = useDocuments();
  const loading = [groceries, purchases, warranties].some((r) => r.isPending);

  const groups = useMemo(() => {
    if (!query.trim()) return [];
    const seen = new Set<string>();
    const groceryHits: Hit[] = [...(groceries.data ?? []), ...(history.data ?? [])]
      .filter((g) => !seen.has(g.id) && (seen.add(g.id), matches(query, [g.name, g.note, g.category])))
      .slice(0, 20)
      .map((g) => ({
        id: g.id,
        icon: ShoppingCart,
        title: g.name,
        detail: g.checked ? [t("search.bought"), g.price != null ? fmt.money(Number(g.price)) : null].filter(Boolean).join(" · ") : t("search.onList"),
        href: g.checked ? "/history" : "/groceries",
      }));
    const purchaseHits: Hit[] = (purchases.data ?? [])
      .filter((p) => matches(query, [p.title, p.store, p.category, p.notes, p.location_name, p.amount]))
      .slice(0, 20)
      .map((p) => ({
        id: p.id,
        icon: Receipt,
        title: p.title,
        detail: [fmt.money(Number(p.amount)), p.store, fmt.date(p.purchased_on)].filter(Boolean).join(" · "),
        href: "/purchases",
      }));
    const warrantyHits: Hit[] = (warranties.data ?? [])
      .filter((w) => matches(query, [w.product, w.brand, w.serial_number, w.provider, w.notes]))
      .map((w) => ({ id: w.id, icon: ShieldCheck, title: w.product, detail: t("search.until", { date: fmt.date(w.end_date) }), href: "/warranties" }));
    const billHits: Hit[] = (bills.data ?? [])
      .filter((b) => matches(query, [b.name, b.provider, b.category, b.notes]))
      .map((b) => ({ id: b.id, icon: CalendarClock, title: b.name, detail: t("search.due", { date: fmt.date(b.next_due) }), href: "/bills" }));
    const taskHits: Hit[] = (maintenance.data ?? [])
      .filter((m) => matches(query, [m.title, m.area, m.notes]))
      .map((m) => ({ id: m.id, icon: Wrench, title: m.title, detail: t("search.due", { date: fmt.date(m.next_due) }), href: "/maintenance" }));
    const documentHits: Hit[] = (documents.data ?? [])
      .filter((d) => matches(query, [d.title, d.holder, d.number, d.notes, t(`docs.kinds.${d.kind}`)]))
      .map((d) => ({
        id: d.id,
        icon: FileBadge,
        title: d.title,
        detail: d.expiry_date ? t("search.until", { date: fmt.date(d.expiry_date) }) : (d.holder ?? t(`docs.kinds.${d.kind}`)),
        href: "/documents",
      }));
    return [
      { key: "tabs.groceries", hits: groceryHits },
      { key: "tabs.purchases", hits: purchaseHits },
      { key: "tabs.warranties", hits: warrantyHits },
      { key: "bills.title", hits: billHits },
      { key: "maintenance.title", hits: taskHits },
      { key: "docs.title", hits: documentHits },
    ].filter((g) => g.hits.length);
  }, [query, groceries.data, history.data, purchases.data, warranties.data, bills.data, maintenance.data, documents.data, fmt, t]);

  return (
    <>
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          autoFocus
          enterKeyHint="search"
          placeholder={t("search.placeholder")}
          className="ps-9"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            router.replace(`/search?q=${encodeURIComponent(e.target.value)}`, { scroll: false });
          }}
        />
      </div>
      {!query.trim() ? (
        <EmptyState icon={Search} title={t("search.title")} subtitle={t("search.hint")} />
      ) : loading ? (
        <LoadingState rows={3} />
      ) : !groups.length ? (
        <EmptyState icon={Search} title={t("search.noResults")} subtitle={t("search.tryOther")} />
      ) : (
        <div className="grid gap-4">
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                {t(g.key)} ({g.hits.length})
              </h2>
              <Card className="gap-0 py-1">
                <ul className="divide-y">
                  {g.hits.map(({ id, icon: Icon, title, detail, href }) => (
                    <li key={id}>
                      <Link href={href} className="flex items-center gap-3 px-4 py-2.5 hover:bg-secondary">
                        <Icon className="size-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate" dir="auto">
                            {title}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export default function SearchPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader back="/more" title={t("search.title")} />
      <Suspense fallback={<LoadingState rows={3} />}>
        <Results />
      </Suspense>
    </>
  );
}
