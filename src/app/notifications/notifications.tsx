"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import {
  groupByDay,
  safeUrl,
  useMarkNotifications,
  useNotifications,
  type AppNotification,
} from "@/lib/notifications";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const router = useRouter();
  const list = useNotifications();
  const mark = useMarkNotifications();
  const [onlyUnread, setOnlyUnread] = useState(false);

  const shown = useMemo(() => (list.data ?? []).filter((n) => !onlyUnread || !n.read_at), [list.data, onlyUnread]);
  const groups = useMemo(() => groupByDay(shown), [shown]);
  const unread = (list.data ?? []).filter((n) => !n.read_at).length;

  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA";
  const time = new Intl.DateTimeFormat(tag, { hour: "numeric", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long" });

  function open(n: AppNotification) {
    if (!n.read_at) mark.mutate({ ids: [n.id], read: true });
    router.push(safeUrl(n.url));
  }

  return (
    <div>
      <PageHeader title={t("inbox.title")} subtitle={t("inbox.subtitle")} back="/home" />

      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex rounded-full bg-secondary p-1 text-sm" role="tablist">
          {([false, true] as const).map((u) => (
            <button
              key={String(u)}
              role="tab"
              aria-selected={onlyUnread === u}
              onClick={() => setOnlyUnread(u)}
              className={cn(
                "rounded-full px-3 py-1 transition-colors",
                onlyUnread === u ? "bg-card font-medium shadow-sm" : "text-muted-foreground",
              )}
            >
              {u ? t("inbox.unread", { count: unread }) : t("inbox.all")}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" disabled={!unread} onClick={() => mark.mutate({ read: true })}>
          <CheckCheck className="size-4" /> {t("inbox.markAll")}
        </Button>
      </div>

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !groups.length ? (
        <EmptyState
          icon={Bell}
          title={onlyUnread ? t("inbox.allRead") : t("inbox.empty")}
          subtitle={onlyUnread ? t("inbox.allReadHint") : t("inbox.emptyHint")}
        />
      ) : (
        <div className="grid gap-5">
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">
                {g.day === "today" || g.day === "yesterday" ? t(`inbox.${g.day}`) : day.format(new Date(g.items[0].created_at))}
              </h2>
              <ul className="grid gap-2">
                {g.items.map((n) => {
                  const title = locale === "ar" ? n.title_ar : n.title_en;
                  const body = locale === "ar" ? n.body_ar : n.body_en;
                  return (
                    <li
                      key={n.id}
                      className={cn("flex items-start gap-2 rounded-xl border bg-card", !n.read_at && "border-primary/40 bg-primary/5")}
                    >
                      <button onClick={() => open(n)} className="min-w-0 flex-1 p-3 text-start active:opacity-70">
                        <p dir="auto" className={cn("block", !n.read_at && "font-semibold")}>
                          {title}
                        </p>
                        {body && (
                          <p dir="auto" className="block text-sm text-muted-foreground">
                            {body}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">{time.format(new Date(n.created_at))}</p>
                      </button>
                      <button
                        onClick={() => mark.mutate({ ids: [n.id], read: !n.read_at })}
                        aria-label={n.read_at ? t("inbox.markUnread") : t("inbox.markRead")}
                        title={n.read_at ? t("inbox.markUnread") : t("inbox.markRead")}
                        className="shrink-0 p-4"
                      >
                        <span
                          className={cn(
                            "block size-2.5 rounded-full border border-primary",
                            n.read_at ? "bg-transparent opacity-40" : "bg-primary",
                          )}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
