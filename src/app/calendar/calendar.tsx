"use client";

import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { BillDialog, PayDialog } from "@/components/BillDialogs";
import { BrandTile } from "@/components/BrandTile";
import { MonthStartButton, useMonthLabel } from "@/components/MonthStart";
import { ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categoryLabel } from "@/lib/categories";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBills } from "@/lib/home-queries";
import type { Bill } from "@/lib/home-types";
import { billsRunRate, buildMoneyMonth, heatLevel, monthWeeks, type MoneyDay, type MoneyEvent } from "@/lib/money-calendar";
import { monthKey, monthStart, shiftMonth } from "@/lib/month";
import { useMonthStart, usePurchases } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import type { Purchase } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "bills" | "spending";
type Event = MoneyEvent<Bill, Purchase>;
type Day = MoneyDay<Bill, Purchase>;

/** How much of the theme's main colour a day gets, by how much was spent on it. */
const HEAT = [0, 10, 18, 28, 42];
const SWIPE = 48;

const monthsApart = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
const isDay = (v: string | null): v is string => !!v && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

export default function CalendarPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const bills = useBills();
  const purchases = usePurchases();
  const today = todayISO();
  const linked = useSearchParams().get("day");
  const startDay = useMonthStart();
  const nameOf = useMonthLabel();
  const thisMonth = monthKey(today, startDay);
  const [day, setDay] = useState<string | null>(isDay(linked) ? linked : null);
  // Counted from the current month, so changing the start day keeps showing the same month.
  const [offset, setOffset] = useState(() => (isDay(linked) ? monthsApart(thisMonth, monthKey(linked, startDay)) : 0));
  const month = shiftMonth(thisMonth, offset);
  const [forward, setForward] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Bill | "new" | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const data = useMemo(() => buildMoneyMonth(bills.data ?? [], purchases.data ?? [], month, today, startDay), [bills.data, purchases.data, month, today, startDay]);
  const weeks = useMemo(() => monthWeeks(month, startDay), [month, startDay]);
  const rate = useMemo(() => billsRunRate(bills.data ?? []), [bills.data]);
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en";
  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" });
    // 4 January 1970 was a Sunday.
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(1970, 0, 4 + i))));
  }, [tag]);

  const first = monthStart(month, startDay);
  const shortMonth = new Intl.DateTimeFormat(tag, { month: "short" });

  function show(next: string) {
    if (next === month) return;
    setForward(next > month);
    setOffset(monthsApart(thisMonth, next));
    setDay(null);
  }
  function endSwipe(e: React.TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    // Pages turn the way the language reads: in Arabic the next month comes from the left.
    show(shiftMonth(month, dx < 0 === (locale !== "ar") ? 1 : -1));
  }

  const keep = (e: Event) => filter === "all" || (filter === "spending") === (e.kind === "spend");
  const groups: { key: string; title: string; late?: boolean; events: Event[] }[] = [];
  if (day) {
    groups.push({ key: day, title: fmt.dayDate(day), events: (data.days.get(day)?.events ?? []).filter(keep) });
  } else {
    if (filter !== "spending" && data.overdue.length) groups.push({ key: "late", title: t("calendar.overdue"), late: true, events: data.overdue });
    // The whole month lists its bills; every purchase would bury them, so those wait for "Spending" or a day.
    const wanted = (e: Event) => (filter === "spending") === (e.kind === "spend");
    for (const [iso, d] of [...data.days].sort(([a], [b]) => a.localeCompare(b))) {
      const events = d.events.filter(wanted);
      if (events.length) groups.push({ key: iso, title: fmt.dayDate(iso), events });
    }
  }

  const total = data.spent + data.due;
  const spentShare = total > 0 ? (data.spent / total) * 100 : 0;
  const slide = forward === (locale !== "ar") ? "slide-in-from-right-6" : "slide-in-from-left-6";
  const loading = bills.isPending || purchases.isPending;
  const failed = bills.isError ? bills : purchases.isError ? purchases : null;

  return (
    <>
      <PageHeader
        back="/more"
        title={t("calendar.title")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("bills.new")}>
            <Plus />
          </Button>
        }
      />
      {loading ? (
        <LoadingState />
      ) : failed ? (
        <ErrorState error={failed.error} onRetry={() => failed.refetch()} />
      ) : (
        <div className="grid gap-4">
          <section className="rounded-xl bg-primary p-5 text-primary-foreground shadow-sm">
            <p className="text-sm opacity-90">
              {t(month < thisMonth ? "calendar.totalPast" : month > thisMonth ? "calendar.totalFuture" : "calendar.total")}
            </p>
            <p key={month} className="animate-in fade-in text-4xl font-semibold tracking-tight tabular-nums duration-300 motion-reduce:animate-none">
              {fmt.money(total)}
            </p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-primary-foreground/25">
              <div className="h-full rounded-full bg-primary-foreground transition-[width] duration-500" style={{ width: `${spentShare}%` }} />
            </div>
            <dl className="mt-3 flex justify-between gap-4 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 opacity-90">
                  <span className="size-2 rounded-full bg-primary-foreground" /> {t("calendar.spent")}
                </dt>
                <dd className="font-semibold tabular-nums">{fmt.money(data.spent)}</dd>
              </div>
              <div className="text-end">
                <dt className="flex items-center justify-end gap-1.5 opacity-90">
                  <span className="size-2 rounded-full bg-primary-foreground/40" /> {t("calendar.due")}
                </dt>
                <dd className="font-semibold tabular-nums">{fmt.money(data.due)}</dd>
                {data.varies > 0 && <dd className="text-xs opacity-90">{t("calendar.varies", { count: data.varies })}</dd>}
              </div>
            </dl>
          </section>

          <Card className="gap-3 overflow-hidden py-4">
            <CardContent className="grid gap-3 px-3">
              <div className="flex items-center gap-1">
                <Button size="icon-sm" variant="ghost" onClick={() => show(shiftMonth(month, -1))} aria-label={t("calendar.prev")}>
                  <ChevronLeft className="rtl:rotate-180" />
                </Button>
                <h2 className="flex-1 text-center font-semibold" aria-live="polite">
                  {nameOf(month)}
                </h2>
                {month !== thisMonth && (
                  <Button size="xs" variant="secondary" onClick={() => show(thisMonth)}>
                    {t("calendar.today")}
                  </Button>
                )}
                <Button size="icon-sm" variant="ghost" onClick={() => show(shiftMonth(month, 1))} aria-label={t("calendar.next")}>
                  <ChevronRight className="rtl:rotate-180" />
                </Button>
              </div>

              <div
                className="touch-pan-y select-none"
                onTouchStart={(e) => (touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)}
                onTouchEnd={endSwipe}
              >
                <div className="mb-1 grid grid-cols-7 text-center text-[11px] text-muted-foreground" aria-hidden>
                  {weekdays.map((w) => (
                    <span key={w} className="truncate">
                      {w}
                    </span>
                  ))}
                </div>
                <div key={month} className={cn("animate-in fade-in grid grid-cols-7 gap-1 duration-300 motion-reduce:animate-none", slide)}>
                  {weeks.flat().map((iso, i) =>
                    iso ? (
                      <DayCell
                        key={iso}
                        iso={iso}
                        monthName={startDay !== 1 && (iso === first || iso.endsWith("-01")) ? shortMonth.format(new Date(`${iso}T00:00:00`)) : undefined}
                        data={data.days.get(iso)}
                        max={data.maxSpent}
                        filter={filter}
                        today={iso === today}
                        selected={iso === day}
                        onSelect={() => setDay(iso === day ? null : iso)}
                      />
                    ) : (
                      <span key={`blank-${i}`} />
                    ),
                  )}
                </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">{t("calendar.hint")}</p>
              <MonthStartButton className="justify-self-center" />
            </CardContent>
          </Card>

          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList className="w-full">
              {(["all", "bills", "spending"] as const).map((f) => (
                <TabsTrigger key={f} value={f}>
                  {t(`calendar.${f}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <section className="grid gap-3">
            <div className="flex min-h-8 items-center justify-between gap-2 px-1">
              <h2 className="font-semibold">
                {day ? fmt.dayDate(day) : t(filter === "spending" ? "calendar.monthSpending" : "calendar.monthBills")}
              </h2>
              {day && (
                <Button size="xs" variant="ghost" onClick={() => setDay(null)}>
                  <CalendarDays /> {t("calendar.wholeMonth")}
                </Button>
              )}
            </div>
            {groups.every((g) => !g.events.length) && (
              <p className="px-1 text-sm text-muted-foreground">
                {t(day ? "calendar.nothing" : filter === "spending" ? "calendar.noSpending" : "calendar.noBills")}
              </p>
            )}
            {groups.map(
              (g) =>
                g.events.length > 0 && (
                  <div key={g.key} className="animate-in fade-in slide-in-from-bottom-2 grid gap-1.5 duration-300 motion-reduce:animate-none">
                    {!day && <h3 className={cn("px-1 text-xs font-medium", g.late ? "text-destructive" : "text-muted-foreground")}>{g.title}</h3>}
                    <Card className="gap-0 py-1">
                      <ul className="divide-y">
                        {g.events.map((e) => (
                          <EventRow key={e.id} event={e} today={today} onEdit={setEditing} onPay={setPaying} />
                        ))}
                      </ul>
                    </Card>
                  </div>
                ),
            )}
            {day && (
              <Button variant="outline" onClick={() => setEditing("new")}>
                <Plus /> {t("calendar.addHere")}
              </Button>
            )}
          </section>

          {rate.month > 0 && (
            <Card className="py-4">
              <CardContent className="grid gap-3 px-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{t("calendar.runRate")}</h2>
                  <Link href="/bills" className="text-sm text-primary">
                    {t("calendar.manage")}
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(["month", "year"] as const).map((k) => (
                    <p key={k} className="min-w-0">
                      <span className="block text-lg font-semibold tabular-nums">{fmt.money(rate[k])}</span>
                      <span className="text-xs text-muted-foreground">{t(k === "month" ? "calendar.perMonth" : "calendar.perYear")}</span>
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {editing && (
        <BillDialog bill={editing === "new" ? null : editing} defaultDue={day ?? undefined} onClose={() => setEditing(null)} />
      )}
      {paying && <PayDialog bill={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

function DayCell({
  iso,
  monthName,
  data,
  max,
  filter,
  today,
  selected,
  onSelect,
}: {
  iso: string;
  /** Shown on the first day of each calendar month when a spending month spans two. */
  monthName?: string;
  data: Day | undefined;
  max: number;
  filter: Filter;
  today: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const bills = filter === "spending" ? [] : (data?.events.filter((e) => e.kind !== "spend") ?? []);
  const heat = filter === "bills" ? 0 : HEAT[heatLevel(data?.spent ?? 0, max)];
  const shown = bills.slice(0, bills.length > 2 ? 1 : 2);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-current={today ? "date" : undefined}
      aria-label={t("calendar.dayLabel", { date: fmt.dayDate(iso), spent: fmt.money(data?.spent ?? 0), bills: bills.map((b) => b.title).join(", ") || "0" })}
      className={cn(
        "flex h-16 min-w-0 flex-col items-center gap-1 rounded-lg pt-1 transition active:scale-90 motion-reduce:transition-none",
        selected && "ring-2 ring-primary",
      )}
      style={{ background: heat ? `color-mix(in oklab, var(--primary) ${heat}%, var(--card))` : undefined }}
    >
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
          today && "bg-primary font-semibold text-primary-foreground",
        )}
      >
        {Number(iso.slice(8))}
      </span>
      {monthName && <span className="-mt-1.5 text-[10px] leading-none text-muted-foreground">{monthName}</span>}
      {bills.length > 0 && (
        <span className="flex items-center -space-x-1.5">
          {shown.map((b) => (
            <BrandTile
              key={b.id}
              name={b.title}
              provider={b.bill?.provider ?? b.purchase?.store}
              className={cn("size-5.5 ring-1 ring-card", b.kind === "paid" && "opacity-50")}
            />
          ))}
          {bills.length > shown.length && (
            <span dir="ltr" className="flex size-5.5 items-center justify-center rounded-[28%] bg-secondary text-[10px] font-semibold text-secondary-foreground ring-1 ring-card">
              +{bills.length - shown.length}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

function EventRow({ event: e, today, onEdit, onPay }: { event: Event; today: string; onEdit: (b: Bill) => void; onPay: (b: Bill) => void }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const { bill, purchase } = e;
  const detail = bill
    ? t(`bills.cycles.${bill.cycle}`)
    : [purchase?.store !== e.title && purchase?.store, categoryLabel(purchase?.category, locale, "")].filter(Boolean).join(" · ");
  const body = (
    <>
      {e.kind === "spend" ? (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[28%] bg-primary/12 text-primary">
          <ShoppingBag className="size-4" />
        </span>
      ) : (
        <BrandTile name={e.title} provider={bill?.provider ?? purchase?.store} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium" dir="auto">
          {e.title}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {e.kind === "paid" && <Badge variant="secondary" className="bg-success/15 text-success">{t("calendar.paid")}</Badge>}
          {bill && e.date < today && <Badge variant="secondary" className="bg-destructive/15 text-destructive">{fmt.date(e.date)}</Badge>}
          {bill && !e.payable && <Badge variant="secondary">{t("calendar.expected")}</Badge>}
          {detail}
        </span>
      </span>
      <span className={cn("shrink-0 text-sm tabular-nums", e.amount == null && "text-muted-foreground")}>
        {e.amount == null ? t("calendar.noAmount") : fmt.money(e.amount)}
      </span>
    </>
  );
  const row = "flex min-w-0 flex-1 items-center gap-3 text-start";
  return (
    <li className="flex items-center gap-2 px-3 py-2.5">
      {bill ? (
        <button type="button" className={row} onClick={() => onEdit(bill)}>
          {body}
        </button>
      ) : (
        <Link href="/purchases" className={row}>
          {body}
        </Link>
      )}
      {bill && e.payable && (
        <Button size="icon-sm" variant="secondary" onClick={() => onPay(bill)} aria-label={t("bills.payTitle", { name: bill.name })}>
          <CheckCircle2 />
        </Button>
      )}
    </li>
  );
}
