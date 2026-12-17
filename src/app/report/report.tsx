"use client";

import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { BudgetBar } from "@/app/home/dashboard";
import { categoryLabel } from "@/lib/categories";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBudgets } from "@/lib/home-queries";
import { useMembers, usePurchases } from "@/lib/queries";
import { buildReport, pctChange, shiftMonth, type Group } from "@/lib/report";
import { monthKey } from "@/lib/schedule";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** "+12%" in red when spending went up, "−8%" in green when it went down. */
function Change({ now, prev }: { now: number; prev: number }) {
  const { t } = useTranslation();
  const pct = pctChange(now, prev);
  if (pct == null) return now > 0 ? <span className="text-xs text-muted-foreground">{t("report.newThisMonth")}</span> : null;
  if (pct === 0) return null;
  const up = pct > 0;
  return (
    <span dir="ltr" className={cn("inline-flex items-center gap-0.5 text-xs tabular-nums", up ? "text-destructive" : "text-success")}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? "+" : "−"}
      {Math.abs(pct)}%
    </span>
  );
}

function GroupRow({ label, g, max, money }: { label: string; g: Group; max: number; money: (n: number) => string }) {
  const { t } = useTranslation();
  if (g.budget != null) {
    return (
      <div className="grid gap-1">
        <BudgetBar label={label} spent={g.total} budget={g.budget} money={money} />
        <p className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{t("report.wasLast", { amount: money(g.prev) })}</span>
          <Change now={g.total} prev={g.prev} />
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-1">
      <div className="flex justify-between gap-2 text-sm">
        <span dir="auto" className="truncate">
          {label}
        </span>
        <span className="tabular-nums">{money(g.total)}</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(2, (g.total / Math.max(1, max)) * 100)}%` }} />
      </div>
      <p className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{t("report.wasLast", { amount: money(g.prev) })}</span>
        <Change now={g.total} prev={g.prev} />
      </p>
    </div>
  );
}

export default function ReportPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const purchases = usePurchases();
  const budgets = useBudgets();
  const members = useMembers();
  const thisMonth = monthKey(todayISO());
  const [month, setMonth] = useState(thisMonth);

  const report = useMemo(
    () =>
      buildReport(
        (purchases.data ?? []).map((p) => ({
          id: p.id,
          title: p.title,
          amount: Number(p.amount) || 0,
          date: p.purchased_on,
          category: p.category,
          store: p.store,
          by: p.created_by,
        })),
        month,
        (budgets.data ?? []).map((b) => ({ category: b.category, monthly_amount: Number(b.monthly_amount) })),
      ),
    [purchases.data, budgets.data, month],
  );

  const monthName = (key: string) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en", { month: "long", year: "numeric" }).format(
      new Date(`${key}-01T00:00:00`),
    );
  const nameOf = (id: string) => members.data?.find((m) => m.user_id === id)?.display_name ?? t("report.unknown");
  const catMax = Math.max(0, ...report.byCategory.map((g) => g.total));
  const storeMax = Math.max(0, ...report.byStore.map((g) => g.total));

  return (
    <>
      <PageHeader back="/more" title={t("report.title")} subtitle={t("report.subtitle")} />

      <div className="mb-4 flex items-center justify-between gap-2">
        <Button size="icon" variant="outline" aria-label={t("report.prevMonth")} onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft className="rtl:rotate-180" />
        </Button>
        <p className="font-semibold">{monthName(month)}</p>
        <Button
          size="icon"
          variant="outline"
          aria-label={t("report.nextMonth")}
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight className="rtl:rotate-180" />
        </Button>
      </div>

      {purchases.isPending ? (
        <LoadingState rows={4} />
      ) : purchases.isError ? (
        <ErrorState error={purchases.error} onRetry={() => purchases.refetch()} />
      ) : (
        <div className="grid gap-4">
          <Card>
            <CardContent className="grid gap-3">
              <div>
                <p className="text-sm text-muted-foreground">{t("report.spent")}</p>
                <p className="text-3xl font-semibold tabular-nums">{fmt.money(report.total)}</p>
                {report.change != null && report.change !== 0 && (
                  <p className={cn("mt-1 flex items-center gap-1 text-sm", report.change > 0 ? "text-destructive" : "text-success")}>
                    {report.change > 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                    {t(report.change > 0 ? "dashboard.moreThanLast" : "dashboard.lessThanLast", { pct: Math.abs(report.change) })}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{t("report.lastMonth", { amount: fmt.money(report.prevTotal) })}</span>
                <span>{t("report.perDay", { amount: fmt.money(report.perDay) })}</span>
                <span>{t("purchase.count", { count: report.count })}</span>
              </div>
              {report.budget != null ? (
                <BudgetBar label={t("budgets.overall")} spent={report.total} budget={report.budget} money={fmt.money} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("report.noBudget")}{" "}
                  <Link href="/budgets" className="text-primary">
                    {t("report.setBudgets")}
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="font-semibold">{t("report.byCategory")}</CardHeader>
            <CardContent className="grid gap-4">
              {report.byCategory.length ? (
                report.byCategory.map((g) => (
                  <GroupRow
                    key={g.key || "none"}
                    label={categoryLabel(g.key, locale, t("dashboard.uncategorized"))}
                    g={g}
                    max={catMax}
                    money={fmt.money}
                  />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">{t("report.noSpending")}</p>
              )}
            </CardContent>
          </Card>

          {report.byStore.length > 0 && (
            <Card>
              <CardHeader className="font-semibold">{t("report.byStore")}</CardHeader>
              <CardContent className="grid gap-4">
                {report.byStore.slice(0, 8).map((g) => (
                  <GroupRow key={g.key} label={g.key} g={g} max={storeMax} money={fmt.money} />
                ))}
              </CardContent>
            </Card>
          )}

          {report.byPerson.length > 1 && (
            <Card>
              <CardHeader className="font-semibold">{t("report.byPerson")}</CardHeader>
              <CardContent className="grid gap-2">
                {report.byPerson.map((g) => (
                  <div key={g.key || "none"} className="flex justify-between gap-2 text-sm">
                    <span dir="auto">{g.key ? nameOf(g.key) : t("report.unknown")}</span>
                    <span className="tabular-nums">
                      {fmt.money(g.total)}{" "}
                      <span className="text-muted-foreground">({Math.round((g.total / Math.max(1, report.total)) * 100)}%)</span>
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {report.top.length > 0 && (
            <Card>
              <CardHeader className="font-semibold">{t("report.top")}</CardHeader>
              <CardContent className="grid gap-2">
                {report.top.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0">
                      <span dir="auto" className="block truncate">
                        {p.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {fmt.date(p.date)}
                        {p.store && <span dir="auto"> · {p.store}</span>}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{fmt.money(p.amount)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
