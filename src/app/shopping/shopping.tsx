"use client";

import { Check, PartyPopper, ShoppingCart, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { PriorityTag } from "@/components/Priority";
import { ShoppingBanner } from "@/components/ShoppingBanner";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { useFormat } from "@/lib/format";
import { matchCatalog } from "@/lib/grocery-catalog";
import { sortByPriority } from "@/lib/priority";
import { notifyHousehold } from "@/lib/push/client";
import { useGroceries, useMemberNames, useToggleGrocery } from "@/lib/queries";
import { emojiFor, groupByAisle } from "@/lib/shopping";
import { useShoppingPresence } from "@/lib/shopping-presence";
import { useAppStore } from "@/lib/store";
import type { GroceryItem } from "@/lib/types";
import { useUserId } from "@/lib/auth";
import { cn } from "@/lib/utils";

const NOTIFY_KEY = "shopping.notifiedAt";
const NOTIFY_EVERY_MS = 30 * 60_000;

/** Keeps the screen on while the list is open (iOS 16.4+ and Android). */
function useWakeLock() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) void lock.release();
      } catch {
        // Not allowed (low battery, not visible): the screen just dims as usual.
      }
    };
    const onVisible = () => document.visibilityState === "visible" && void request();
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
}

/** Tells everyone else "X is shopping now", live and with one notification per half hour. */
function useAnnounceShopping() {
  const setShopping = useShoppingPresence((s) => s.setShopping);
  useEffect(() => {
    setShopping(true);
    const last = Number(localStorage.getItem(NOTIFY_KEY) ?? 0);
    if (Date.now() - last > NOTIFY_EVERY_MS) {
      localStorage.setItem(NOTIFY_KEY, String(Date.now()));
      void notifyHousehold({ event: "shopping_started" });
    }
    return () => setShopping(false);
  }, [setShopping]);
}

function ShopRow({ item, names }: { item: GroceryItem; names: Map<string, string> }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const toggle = useToggleGrocery();
  const me = useUserId();
  const typical = item.price ?? matchCatalog(item.name)?.price;
  const boughtBy = item.checked && item.checked_by && item.checked_by !== me ? names.get(item.checked_by) : undefined;

  return (
    <li>
      <button
        type="button"
        aria-pressed={item.checked}
        onClick={() => toggle.mutate(item)}
        className={cn(
          "flex min-h-16 w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-start transition active:scale-[0.98]",
          item.checked && "bg-secondary/60",
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
            item.checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
          )}
        >
          {item.checked && <Check className="size-5" />}
        </span>
        <span className="text-2xl leading-none" aria-hidden>
          {emojiFor(item.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span dir="auto" className={cn("block text-lg leading-snug", item.checked && "text-muted-foreground line-through")}>
            {item.name}
            {item.quantity != null && <span className="text-muted-foreground"> ×{item.quantity}</span>}
          </span>
          {!item.checked && item.priority === 2 && <PriorityTag priority={2} className="text-sm" />}
          {(item.note || boughtBy) && (
            <span dir="auto" className="block text-sm text-muted-foreground">
              {boughtBy ? t("shopping.boughtBy", { name: boughtBy }) : item.note}
            </span>
          )}
        </span>
        {!item.checked && typical != null && (
          <span className="shrink-0 text-sm text-muted-foreground">~{fmt.money(Number(typical))}</span>
        )}
      </button>
    </li>
  );
}

export default function ShoppingPage() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const { data, isPending, error, refetch } = useGroceries();
  const names = useMemberNames();
  const toggle = useToggleGrocery();
  useWakeLock();
  useAnnounceShopping();

  // Urgent items first inside each aisle.
  const open = useMemo(() => sortByPriority(data?.filter((i) => !i.checked) ?? []), [data]);
  const done = useMemo(() => data?.filter((i) => i.checked) ?? [], [data]);
  const aisles = useMemo(() => groupByAisle(open), [open]);
  const total = (data?.length ?? 0) || 1;
  const progress = Math.round((done.length / total) * 100);
  const lastDone = done
    .filter((i) => i.checked_at)
    .sort((a, b) => (b.checked_at ?? "").localeCompare(a.checked_at ?? ""))[0];

  return (
    <>
      <PageHeader
        title={t("shopping.title")}
        back="/groceries"
        subtitle={data?.length ? t("shopping.progress", { done: done.length, total: data.length }) : undefined}
        action={
          <Button asChild size="sm">
            <Link href="/groceries">
              <Check /> {t("shopping.finish")}
            </Link>
          </Button>
        }
      />

      {data && data.length > 0 && (
        <div className="sticky top-0 z-10 -mx-4 mb-4 grid gap-2 bg-background/95 px-4 py-2 backdrop-blur">
          <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          {lastDone && (
            <Button
              variant="ghost"
              size="sm"
              className="max-w-full justify-self-start text-muted-foreground"
              onClick={() => toggle.mutate(lastDone)}
            >
              <Undo2 className="rtl:-scale-x-100" />
              <span className="truncate">{t("shopping.undo", { name: lastDone.name })}</span>
            </Button>
          )}
        </div>
      )}

      <ShoppingBanner className="mb-4" />

      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState icon={ShoppingCart} title={t("grocery.emptyTitle")} subtitle={t("grocery.emptySubtitle")} />
      ) : (
        <div className="grid gap-6">
          {open.length === 0 && (
            <div className="grid justify-items-center gap-3 rounded-xl border bg-card p-6 text-center">
              <PartyPopper className="size-10 text-primary" />
              <p className="text-lg font-semibold">{t("shopping.allDone")}</p>
              <p className="text-sm text-muted-foreground">{t("shopping.allDoneHint")}</p>
              <Button asChild>
                <Link href="/groceries">{t("shopping.finish")}</Link>
              </Button>
            </div>
          )}
          {aisles.map((aisle) => (
            <section key={aisle.id} className="grid gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <span aria-hidden>{aisle.emoji}</span>
                {locale === "ar" ? aisle.ar : aisle.en}
                <span className="font-normal">({aisle.items.length})</span>
              </h2>
              <ul className="grid gap-2">
                {aisle.items.map((i) => (
                  <ShopRow key={i.id} item={i} names={names} />
                ))}
              </ul>
            </section>
          ))}
          {done.length > 0 && (
            <section className="grid gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Check className="size-4" /> {t("shopping.inCart", { count: done.length })}
              </h2>
              <ul className="grid gap-2 opacity-80">
                {done.map((i) => (
                  <ShopRow key={i.id} item={i} names={names} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
