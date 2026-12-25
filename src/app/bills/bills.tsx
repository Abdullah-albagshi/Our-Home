"use client";

import { CalendarClock, CalendarDays, CheckCircle2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { BillDialog, PayDialog } from "@/components/BillDialogs";
import { BrandTile } from "@/components/BrandTile";
import { DueBadge } from "@/components/DueBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFormat } from "@/lib/format";
import { useBills, useDeleteBill, useRestoreRow } from "@/lib/home-queries";
import type { Bill } from "@/lib/home-types";
import { monthlyCost } from "@/lib/schedule";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export default function BillsPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const bills = useBills();
  const del = useDeleteBill();
  const restore = useRestoreRow("bills");
  const [editing, setEditing] = useState<Bill | null | "new">(null);
  const [paying, setPaying] = useState<Bill | null>(null);

  const active = bills.data?.filter((b) => b.active) ?? [];
  const done = bills.data?.filter((b) => !b.active) ?? [];
  const perMonth = active.reduce((s, b) => s + monthlyCost(b.amount != null ? Number(b.amount) : null, b.cycle), 0);

  function remove(b: Bill) {
    del.mutate(b.id, {
      onSuccess: () => toast.undo(t("common.deleted", { name: b.name }), () => restore.mutate(b)),
      onError: toast.error,
    });
  }

  return (
    <>
      <PageHeader
        back="/more"
        title={t("bills.title")}
        subtitle={active.length ? t("bills.perMonth", { amount: fmt.money(perMonth) }) : undefined}
        action={
          <>
            <Button size="icon" variant="ghost" asChild>
              <Link href="/calendar" aria-label={t("calendar.title")}>
                <CalendarDays />
              </Link>
            </Button>
            <Button size="icon" onClick={() => setEditing("new")} aria-label={t("bills.new")}>
              <Plus />
            </Button>
          </>
        }
      />
      {bills.isPending ? (
        <LoadingState />
      ) : bills.isError ? (
        <ErrorState error={bills.error} onRetry={() => bills.refetch()} />
      ) : !bills.data.length ? (
        <EmptyState
          icon={CalendarClock}
          title={t("bills.emptyTitle")}
          subtitle={t("bills.emptySubtitle")}
          action={<Button onClick={() => setEditing("new")}><Plus /> {t("bills.new")}</Button>}
        />
      ) : (
        <div className="grid gap-2">
          {[...active, ...done].map((b) => (
            <Card key={b.id} className={cn("py-3", !b.active && "opacity-60")}>
              <CardContent className="flex items-center gap-3 px-4">
                <BrandTile name={b.name} provider={b.provider} />
                <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setEditing(b)}>
                  <p className="truncate font-medium" dir="auto">
                    {b.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {b.active ? <DueBadge date={b.next_due} soonDays={3} /> : t("bills.finished")}
                    <span>{t(`bills.cycles.${b.cycle}`)}</span>
                    {b.amount != null && <span className="tabular-nums">{fmt.money(Number(b.amount))}</span>}
                  </p>
                </button>
                {b.active && (
                  <Button size="sm" variant="secondary" onClick={() => setPaying(b)}>
                    <CheckCircle2 /> {t("bills.paid")}
                  </Button>
                )}
                <Button size="icon-sm" variant="ghost" onClick={() => remove(b)} aria-label={t("common.delete")}>
                  <Trash2 />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <BillDialog bill={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {paying && <PayDialog bill={paying} onClose={() => setPaying(null)} />}
    </>
  );
}
