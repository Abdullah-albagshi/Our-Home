"use client";

import { Plus, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/Switch";
import { useFormat } from "@/lib/format";
import { useDeleteRecurring, useRecurringGroceries, useSaveRecurring } from "@/lib/home-queries";
import { toast } from "@/lib/toast";

const EVERY = [7, 14, 30];

export default function RecurringPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const items = useRecurringGroceries();
  const save = useSaveRecurring();
  const del = useDeleteRecurring();
  const [name, setName] = useState("");
  const [every, setEvery] = useState(7);

  return (
    <>
      <PageHeader back="/more" title={t("recurring.title")} subtitle={t("recurring.subtitle")} />
      <Card className="mb-4 py-4">
        <CardContent className="grid gap-3 px-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              save.mutate(
                { name: name.trim(), every_days: every, active: true },
                { onSuccess: () => setName(""), onError: toast.error },
              );
            }}
          >
            <Input dir="auto" placeholder={t("recurring.placeholder")} value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" size="icon" disabled={!name.trim() || save.isPending} aria-label={t("common.add")}>
              <Plus />
            </Button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {EVERY.map((d) => (
              <Button key={d} type="button" size="sm" variant={every === d ? "default" : "outline"} onClick={() => setEvery(d)}>
                {t(`recurring.every.${d}`)}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
      {items.isPending ? (
        <LoadingState rows={3} />
      ) : items.isError ? (
        <ErrorState error={items.error} onRetry={() => items.refetch()} />
      ) : !items.data.length ? (
        <EmptyState icon={Repeat} title={t("recurring.emptyTitle")} subtitle={t("recurring.emptySubtitle")} />
      ) : (
        <div className="grid gap-2">
          {items.data.map((r) => (
            <Card key={r.id} className="py-3">
              <CardContent className="flex items-center gap-3 px-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" dir="auto">
                    {r.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t(`recurring.every.${r.every_days}`, { defaultValue: t("recurring.everyDays", { count: r.every_days }) })}
                    {" · "}
                    {r.active ? t("recurring.nextOn", { date: fmt.date(r.next_on) }) : t("recurring.paused")}
                  </p>
                </div>
                <Switch
                  checked={r.active}
                  label={t("recurring.active")}
                  onChange={(active) => save.mutate({ id: r.id, active })}
                />
                <Button size="icon-sm" variant="ghost" aria-label={t("common.delete")} onClick={() => del.mutate(r.id)}>
                  <Trash2 />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
