"use client";

import {
  CalendarClock,
  CalendarDays,
  FileBadge,
  ChevronRight,
  PiggyBank,
  Receipt,
  ShieldAlert,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { useMonthLabel } from "@/components/MonthStart";
import { InstallCard } from "@/components/InstallCard";
import { TodayCard } from "@/components/TodayCard";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { needsAttention } from "@/lib/badge-count";
import { categoryLabel, sameCategory } from "@/lib/categories";
import { daysUntil, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBills, useBudgets, useDocuments, useMaintenance } from "@/lib/home-queries";
import { monthKey, monthStart, previousMonthKey } from "@/lib/month";
import { useGroceries, useMembership, useMonthStart, usePurchases, useWarranties } from "@/lib/queries";
import { budgetLevel, monthlyTotals, summarizeMonth, type BudgetLevel } from "@/lib/schedule";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

function greetingKey(hour = new Date().getHours()) {
  if (hour < 12) return "dashboard.morning";
  if (hour < 18) return "dashboard.afternoon";
  return "dashboard.evening";
}

const LEVEL_BAR: Record<BudgetLevel, string> = { ok: "bg-primary", warn: "bg-warning", over: "bg-destructive" };

export default function DashboardPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const membership = useMembership().data;
  const purchases = usePurchases();
  const groceries = useGroceries();
  const warranties = useWarranties();
  const bills = useBills();
  const maintenance = useMaintenance();
  const documents = useDocuments();
  const budgets = useBudgets();

  const startDay = useMonthStart();
  const nameOf = useMonthLabel();
  const thisMonth = monthKey(todayISO(), startDay);
  const spend = useMemo(
    () => (purchases.data ?? []).map((p) => ({ amount: Number(p.amount) || 0, date: p.purchased_on, category: p.category, store: p.store })),
    [purchases.data],
  );
  const now = useMemo(() => summarizeMonth(spend, thisMonth, startDay), [spend, thisMonth, startDay]);
  const prev = useMemo(() => summarizeMonth(spend, previousMonthKey(thisMonth), startDay), [spend, thisMonth, startDay]);
  const trend = useMemo(() => monthlyTotals(spend, 6, todayISO(), startDay), [spend, startDay]);
  const trendMax = Math.max(1, ...trend.map((m) => m.total));
  const change = prev.total > 0 ? Math.round(((now.total - prev.total) / prev.total) * 100) : null;

  const overall = budgets.data?.find((b) => !b.category);
  const categoryBudgets = budgets.data?.filter((b) => b.category) ?? [];

  const toBuy = groceries.data?.filter((g) => !g.checked).length ?? 0;

  type Upcoming = { id: string; icon: LucideIcon; title: string; days: number; href: string; detail?: string };
  // What the Today card already shows is left out here.
  const upcoming: Upcoming[] = useMemo(() => {
    const today = todayISO();
    const items: Upcoming[] = [];
    for (const b of bills.data ?? [])
      if (b.active && !needsAttention.bill(b, today) && daysUntil(b.next_due) <= 14)
        items.push({
          id: `b${b.id}`,
          icon: Receipt,
          title: b.name,
          days: daysUntil(b.next_due),
          href: "/bills",
          detail: b.amount ? fmt.money(Number(b.amount)) : undefined,
        });
    for (const m of maintenance.data ?? [])
      if (!needsAttention.upkeep(m, today) && daysUntil(m.next_due) <= 14)
        items.push({ id: `m${m.id}`, icon: Wrench, title: m.title, days: daysUntil(m.next_due), href: "/maintenance" });
    for (const w of warranties.data ?? []) {
      if (needsAttention.warranty(w, today)) continue;
      const d = daysUntil(w.end_date);
      if (d >= -7 && d <= 30) items.push({ id: `w${w.id}`, icon: ShieldAlert, title: w.product, days: d, href: "/warranties" });
    }
    for (const d of documents.data ?? []) {
      if (!d.expiry_date || needsAttention.document(d, today)) continue;
      const days = daysUntil(d.expiry_date);
      if (days >= -30 && days <= Math.max(14, d.remind_days))
        items.push({ id: `d${d.id}`, icon: FileBadge, title: d.title, days, href: "/documents", detail: d.holder ?? undefined });
    }
    return items.sort((a, b) => a.days - b.days).slice(0, 6);
  }, [bills.data, maintenance.data, warranties.data, documents.data, fmt]);

  const dueLabel = (days: number) =>
    days < 0 ? t("due.overdue", { count: -days }) : days === 0 ? t("due.today") : t("due.inDays", { count: days });

  return (
    <>
      <PageHeader
        title={t(greetingKey(), { name: membership?.member.display_name ?? "" })}
        subtitle={membership?.household.name}
        action={
          <Link href="/settings" aria-label={t("tabs.settings")}>
            <Avatar name={membership?.member.display_name ?? ""} path={membership?.member.avatar_path} className="size-10" />
          </Link>
        }
      />

      <div className="grid gap-4">
        <InstallCard />
        <TodayCard />

        {/* This month */}
        <Card className="overflow-hidden">
          <CardContent className="grid gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">{t("dashboard.spentThisMonth")}</p>
                {startDay !== 1 && <p className="text-xs text-muted-foreground">{nameOf(thisMonth)}</p>}
                {purchases.isPending ? (
                  <Skeleton className="mt-1 h-9 w-36" />
                ) : (
                  <p className="text-3xl font-semibold tabular-nums">{fmt.money(now.total)}</p>
                )}
                {change != null && (
                  <p
                    className={cn(
                      "mt-1 flex items-center gap-1 text-sm",
                      change > 0 ? "text-destructive" : "text-success",
                    )}
                  >
                    {change > 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                    {t(change > 0 ? "dashboard.moreThanLast" : "dashboard.lessThanLast", { pct: Math.abs(change) })}
                  </p>
                )}
              </div>
              <Link href="/purchases" className="text-sm text-primary">
                {t("purchase.count", { count: now.count })}
              </Link>
            </div>

            {overall && (
              <BudgetBar
                label={t("budgets.overall")}
                spent={now.total}
                budget={Number(overall.monthly_amount)}
                money={fmt.money}
              />
            )}

            {/* Last 6 months */}
            <div>
              <p className="mb-2 text-xs text-muted-foreground">{t("dashboard.last6")}</p>
              <div className="flex h-24 items-end gap-2" role="list">
                {trend.map((m) => {
                  const current = m.key === thisMonth;
                  // A month from a salary day covers two calendar months, so it shows its first day (27/12).
                  const label =
                    startDay === 1
                      ? new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory" : "en", { month: "short" }).format(new Date(`${m.key}-01T00:00:00`))
                      : fmt.date(monthStart(m.key, startDay)).slice(0, 5);
                  return (
                    <div
                      key={m.key}
                      role="listitem"
                      title={`${nameOf(m.key)}: ${fmt.money(m.total)}`}
                      aria-label={`${nameOf(m.key)}: ${fmt.money(m.total)}`}
                      className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                        {Math.round(m.total)}
                      </span>
                      <span
                        className={cn("w-full max-w-8 rounded-t-[4px] transition-colors", current ? "bg-primary" : "bg-primary/35")}
                        style={{ height: `${Math.max(2, (m.total / trendMax) * 100)}%` }}
                      />
                      <span className={cn("text-[11px]", current ? "font-semibold" : "text-muted-foreground")}>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick tiles */}
        <div className="grid grid-cols-2 gap-3">
          <Tile href="/groceries" icon={ShoppingCart} label={t("dashboard.toBuy")} value={String(toBuy)} />
          <Tile
            href="/bills"
            icon={CalendarClock}
            label={t("dashboard.billsDue")}
            value={String((bills.data ?? []).filter((b) => b.active && daysUntil(b.next_due) <= 7).length)}
          />
        </div>

        {/* Coming up */}
        <Card>
          <CardHeader className="flex items-center justify-between font-semibold">
            {t("dashboard.comingUp")}
            <Link href="/calendar" className="flex items-center gap-1 text-sm font-normal text-primary">
              <CalendarDays className="size-4" /> {t("calendar.title")}
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("dashboard.nothingDue")}</p>
            ) : (
              <ul className="grid gap-1">
                {upcoming.map(({ id, icon: Icon, title, days, href, detail }) => (
                  <li key={id}>
                    <Link href={href} className="flex items-center gap-3 rounded-md p-2 -mx-2 hover:bg-secondary">
                      <span
                        className={cn(
                          "rounded-full p-2",
                          days < 0 ? "bg-destructive/15 text-destructive" : days <= 3 ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate" dir="auto">
                          {title}
                        </span>
                        <span className="text-xs text-muted-foreground">{dueLabel(days)}</span>
                      </span>
                      {detail && <span className="text-sm tabular-nums">{detail}</span>}
                      <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Where it went */}
        <Card>
          <CardHeader className="flex items-center justify-between font-semibold">
            {t("dashboard.byCategory")}
            <Link href="/budgets" className="flex items-center gap-1 text-sm font-normal text-primary">
              <PiggyBank className="size-4" /> {t("budgets.title")}
            </Link>
          </CardHeader>
          <CardContent className="grid gap-3">
            {now.byCategory.length === 0 && <p className="text-sm text-muted-foreground">{t("dashboard.noSpending")}</p>}
            {now.byCategory.slice(0, 6).map((c) => {
              const budget = categoryBudgets.find((b) => sameCategory(b.category, c.key));
              const label = categoryLabel(c.key, locale, t("dashboard.uncategorized"));
              return budget ? (
                <BudgetBar key={c.key} label={label} spent={c.total} budget={Number(budget.monthly_amount)} money={fmt.money} />
              ) : (
                <ShareBar key={c.key} label={label} value={c.total} max={now.byCategory[0].total} money={fmt.money} />
              );
            })}
          </CardContent>
        </Card>

        {now.byStore.filter((s) => s.key).length > 0 && (
          <Card>
            <CardHeader className="font-semibold">{t("dashboard.byStore")}</CardHeader>
            <CardContent className="grid gap-3">
              {now.byStore
                .filter((s) => s.key)
                .slice(0, 5)
                .map((s, _i, all) => (
                  <ShareBar key={s.key} label={s.key} value={s.total} max={all[0].total} money={fmt.money} />
                ))}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}

function Tile({ href, icon: Icon, label, value }: { href: string; icon: LucideIcon; label: string; value: string }) {
  return (
    <Link href={href} className="active:scale-[0.98] transition-transform">
      <Card className="h-full py-4">
        <CardContent className="flex items-center gap-3 px-4">
          <span className="rounded-xl bg-primary/12 p-2.5 text-primary">
            <Icon className="size-5" />
          </span>
          <span>
            <span className="block text-2xl font-semibold tabular-nums">{value}</span>
            <span className="text-xs text-muted-foreground">{label}</span>
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

function ShareBar({ label, value, max, money }: { label: string; value: number; max: number; money: (n: number) => string }) {
  return (
    <div className="grid gap-1">
      <div className="flex justify-between gap-2 text-sm">
        <span dir="auto" className="truncate">
          {label}
        </span>
        <span className="tabular-nums">{money(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

export function BudgetBar({
  label,
  spent,
  budget,
  money,
}: {
  label: string;
  spent: number;
  budget: number;
  money: (n: number) => string;
}) {
  const { t } = useTranslation();
  const level = budgetLevel(spent, budget);
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 100;
  return (
    <div className="grid gap-1">
      <div className="flex justify-between gap-2 text-sm">
        <span dir="auto" className="truncate">
          {label}
        </span>
        <span className="tabular-nums">
          {money(spent)} <span className="text-muted-foreground">/ {money(budget)}</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-colors", LEVEL_BAR[level])} style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
      <p className={cn("text-xs", level === "over" ? "text-destructive" : level === "warn" ? "text-warning" : "text-muted-foreground")}>
        {level === "over"
          ? t("budgets.over", { amount: money(spent - budget) })
          : t("budgets.left", { amount: money(budget - spent) })}
      </p>
    </div>
  );
}
