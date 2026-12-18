"use client";

import {
  CalendarClock,
  ChevronRight,
  FileBadge,
  ListTodo,
  MessageCircle,
  PartyPopper,
  Refrigerator,
  ShieldAlert,
  ShoppingCart,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserId } from "@/lib/auth";
import { useChatMessages, useChatUnread } from "@/lib/chat";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBills, useDocuments, useMaintenance } from "@/lib/home-queries";
import { usePantry } from "@/lib/kitchen-queries";
import { useGroceries, useMemberNames, useWarranties } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { buildToday, type TodayItem, type TodayKind } from "@/lib/today";
import { useTodos } from "@/lib/todos";
import { cn } from "@/lib/utils";

const ICON: Record<TodayKind, LucideIcon> = {
  todo: ListTodo,
  bill: CalendarClock,
  upkeep: Wrench,
  warranty: ShieldAlert,
  document: FileBadge,
  pantry: Refrigerator,
};

/** Rows shown per section before "N more". */
const LIMIT = 4;

/**
 * Top of Home: everything that needs attention now, in one place. Lists exactly
 * what the app icon badge counts (see lib/today.ts), each row opening its page.
 */
export function TodayCard() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const userId = useUserId();
  const todos = useTodos();
  const bills = useBills();
  const maintenance = useMaintenance();
  const warranties = useWarranties();
  const documents = useDocuments();
  const pantry = usePantry();
  const groceries = useGroceries();
  const messages = useChatMessages();
  const unreadChat = useChatUnread();
  const names = useMemberNames();

  const today = todayISO();
  const summary = useMemo(
    () =>
      buildToday(
        {
          todos: todos.data,
          bills: bills.data,
          maintenance: maintenance.data,
          warranties: warranties.data,
          documents: documents.data,
          pantry: pantry.data,
          groceries: groceries.data,
          unreadChat,
        },
        userId,
        today,
      ),
    [todos.data, bills.data, maintenance.data, warranties.data, documents.data, pantry.data, groceries.data, unreadChat, userId, today],
  );

  const loading = todos.isPending || bills.isPending || maintenance.isPending || groceries.isPending;
  const lastMessage = unreadChat > 0 ? (messages.data ?? []).findLast((m) => m.sender !== userId && !m.deleted_at) : undefined;
  const dateLabel = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory" : "en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const dueLabel = (days: number) =>
    days < 0 ? t("due.overdue", { count: -days }) : days === 0 ? t("due.today") : t("due.inDays", { count: days });
  const expiryLabel = (days: number) =>
    days < 0 ? t("today.expired", { count: -days }) : days === 0 ? t("today.expiresToday") : t("today.expiresIn", { count: days });

  return (
    <Card className="gap-3">
      <CardHeader className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{t("today.title")}</p>
          <p className="text-xs text-muted-foreground">{dateLabel}</p>
        </div>
        {summary.total > 0 && (
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-sm font-semibold tabular-nums text-primary-foreground">
            {summary.total}
          </span>
        )}
      </CardHeader>
      <CardContent className="grid gap-3">
        {loading ? (
          <div className="grid gap-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : summary.total === 0 ? (
          <div className="flex items-center gap-3 rounded-lg bg-secondary/60 p-3">
            <span className="rounded-full bg-success/15 p-2 text-success">
              <PartyPopper className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{t("today.allClear")}</span>
              <span className="block text-xs text-muted-foreground">{t("today.allClearHint")}</span>
            </span>
          </div>
        ) : (
          <>
            {(unreadChat > 0 || summary.urgentGroceries.length > 0) && (
              <ul className="grid gap-1">
                {unreadChat > 0 && (
                  <Row
                    href="/chat"
                    icon={MessageCircle}
                    tone="primary"
                    title={t("today.chat", { count: unreadChat })}
                    detail={
                      lastMessage
                        ? `${names.get(lastMessage.sender ?? "") ?? ""}${names.get(lastMessage.sender ?? "") ? ": " : ""}${
                            lastMessage.body || (lastMessage.image_path ? t("chat.photo") : lastMessage.ref_label ?? "")
                          }`
                        : undefined
                    }
                  />
                )}
                {summary.urgentGroceries.length > 0 && (
                  <Row
                    href="/groceries"
                    icon={ShoppingCart}
                    tone="destructive"
                    title={t("today.urgentGroceries", { count: summary.urgentGroceries.length })}
                    detail={summary.urgentGroceries.join(locale === "ar" ? "، " : ", ")}
                  />
                )}
              </ul>
            )}
            <Section title={t("today.due")} items={summary.due} label={dueLabel} money={fmt.money} />
            <Section title={t("today.expiring")} items={summary.expiring} label={expiryLabel} money={fmt.money} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  items,
  label,
  money,
}: {
  title: string;
  items: TodayItem[];
  label: (days: number) => string;
  money: (n: number) => string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  const shown = open ? items : items.slice(0, LIMIT);
  const rest = items.length - shown.length;
  return (
    <section className="grid gap-1">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="grid gap-1">
        {shown.map((item) => (
          <Row
            key={`${item.kind}${item.id}`}
            href={item.href}
            icon={ICON[item.kind]}
            tone={item.days < 0 || item.urgent ? "destructive" : "warning"}
            title={item.title}
            detail={`${t(`today.kind.${item.kind}`)} · ${label(item.days)}`}
            end={item.amount ? <span className="text-sm tabular-nums">{money(Number(item.amount))}</span> : undefined}
          />
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" onClick={() => setOpen(true)} className="justify-self-start ps-11 text-start text-xs text-primary">
          {t("today.more", { count: rest })}
        </button>
      )}
    </section>
  );
}

const TONE = {
  primary: "bg-primary/12 text-primary",
  warning: "bg-warning/15 text-warning",
  destructive: "bg-destructive/15 text-destructive",
} as const;

function Row({
  href,
  icon: Icon,
  tone,
  title,
  detail,
  end,
}: {
  href: string;
  icon: LucideIcon;
  tone: keyof typeof TONE;
  title: string;
  detail?: string;
  end?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex items-center gap-3 rounded-md p-2 hover:bg-secondary active:bg-secondary">
        <span className={cn("shrink-0 rounded-full p-2", TONE[tone])}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate" dir="auto">
            {title}
          </span>
          {detail && (
            <span className="block truncate text-xs text-muted-foreground" dir="auto">
              {detail}
            </span>
          )}
        </span>
        {end}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
      </Link>
    </li>
  );
}
