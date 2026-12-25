"use client";

import { CheckCircle2, Plus, Trash2, Wrench } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { DueBadge } from "@/components/DueBadge";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useDeleteMaintenance, useMaintenance, useMarkMaintenanceDone, useRestoreRow, useSaveMaintenance } from "@/lib/home-queries";
import type { EveryUnit, MaintenanceTask } from "@/lib/home-types";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { nextMaintenanceDue } from "@/lib/schedule";
import { toast } from "@/lib/toast";

const UNITS: EveryUnit[] = ["day", "week", "month", "year"];

/** Typical household upkeep in Saudi homes, as one-tap presets. */
const PRESETS: { key: string; count: number; unit: EveryUnit; area: string }[] = [
  { key: "acFilters", count: 1, unit: "month", area: "ac" },
  { key: "acService", count: 6, unit: "month", area: "ac" },
  { key: "waterFilter", count: 6, unit: "month", area: "kitchen" },
  { key: "waterTank", count: 6, unit: "month", area: "home" },
  { key: "pestControl", count: 3, unit: "month", area: "home" },
  { key: "carOil", count: 6, unit: "month", area: "car" },
  { key: "smokeAlarm", count: 1, unit: "year", area: "home" },
];

function TaskDialog({ task, onClose }: { task: MaintenanceTask | null; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveMaintenance();
  const [title, setTitle] = useState(task?.title ?? "");
  const [area, setArea] = useState(task?.area ?? "");
  const [count, setCount] = useState(String(task?.every_count ?? 3));
  const [unit, setUnit] = useState<EveryUnit>(task?.every_unit ?? "month");
  const [lastDone, setLastDone] = useState(task?.last_done ?? "");
  const [nextDue, setNextDue] = useState(task?.next_due ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [remind, setRemind] = useState<number[]>(task?.remind_offsets ?? [...DEFAULT_REMINDERS.maintenance]);
  const n = Math.max(1, parseInt(count) || 1);
  const computedDue = nextDue || (lastDone ? nextMaintenanceDue(lastDone, n, unit) : todayISO());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.mutate(
      {
        id: task?.id,
        title: title.trim(),
        area: area.trim() || null,
        every_count: n,
        every_unit: unit,
        last_done: lastDone || null,
        next_due: computedDue,
        notes: notes.trim() || null,
        remind_offsets: remind,
      },
      {
        onSuccess: () => {
          toast.success(t("common.saved"));
          onClose();
        },
        onError: toast.error,
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{task ? t("maintenance.edit") : t("maintenance.new")}</DialogTitle>
          </DialogHeader>
          {!task && (
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p.key}
                  type="button"
                  size="xs"
                  variant="secondary"
                  onClick={() => {
                    setTitle(t(`maintenance.presets.${p.key}`));
                    setArea(t(`maintenance.areas.${p.area}`));
                    setCount(String(p.count));
                    setUnit(p.unit);
                  }}
                >
                  {t(`maintenance.presets.${p.key}`)}
                </Button>
              ))}
            </div>
          )}
          <Field label={t("maintenance.task")} htmlFor="m-title">
            <Input id="m-title" placeholder={t("ph.maintTitle")} required value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t("maintenance.every")}>
            <div className="flex gap-2">
              <Input
                inputMode="numeric"
                className="w-20"
                placeholder={t("ph.count")}
                value={count}
                onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))}
                aria-label={t("maintenance.every")}
              />
              <div className="flex flex-1 flex-wrap gap-1.5">
                {UNITS.map((u) => (
                  <Button key={u} type="button" size="sm" variant={unit === u ? "default" : "outline"} onClick={() => setUnit(u)}>
                    {t(`maintenance.units.${u}`, { count: n })}
                  </Button>
                ))}
              </div>
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("maintenance.lastDone")} htmlFor="m-last">
              <Input id="m-last" type="date" value={lastDone} onChange={(e) => setLastDone(e.target.value)} />
            </Field>
            <Field label={t("maintenance.nextDue")} htmlFor="m-next">
              <Input id="m-next" type="date" value={computedDue} onChange={(e) => setNextDue(e.target.value)} />
            </Field>
          </div>
          <RemindPicker value={remind} onChange={setRemind} />
          <Field label={t("maintenance.area")} htmlFor="m-area">
            <Input id="m-area" placeholder={t("ph.area")} value={area} onChange={(e) => setArea(e.target.value)} />
          </Field>
          <Field label={t("purchase.notes")} htmlFor="m-notes">
            <Textarea id="m-notes" placeholder={t("ph.notes")} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!title.trim()} loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function MaintenancePage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const tasks = useMaintenance();
  const done = useMarkMaintenanceDone();
  const del = useDeleteMaintenance();
  const restore = useRestoreRow("maintenance_tasks");
  const [editing, setEditing] = useState<MaintenanceTask | null | "new">(null);

  return (
    <>
      <PageHeader
        back="/more"
        title={t("maintenance.title")}
        subtitle={t("maintenance.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("maintenance.new")}>
            <Plus />
          </Button>
        }
      />
      {tasks.isPending ? (
        <LoadingState />
      ) : tasks.isError ? (
        <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
      ) : !tasks.data.length ? (
        <EmptyState
          icon={Wrench}
          title={t("maintenance.emptyTitle")}
          subtitle={t("maintenance.emptySubtitle")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("maintenance.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-2">
          {tasks.data.map((m) => (
            <Card key={m.id} className="py-3">
              <CardContent className="flex items-center gap-3 px-4">
                <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setEditing(m)}>
                  <p className="truncate font-medium" dir="auto">
                    {m.title}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <DueBadge date={m.next_due} />
                    <span>{t("maintenance.everyLabel", { count: m.every_count, unit: t(`maintenance.units.${m.every_unit}`, { count: m.every_count }) })}</span>
                    {m.last_done && <span>{t("maintenance.lastOn", { date: fmt.date(m.last_done) })}</span>}
                  </p>
                </button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={done.isPending}
                  onClick={() =>
                    done.mutate(m, { onSuccess: () => toast.success(t("maintenance.doneToast")), onError: toast.error })
                  }
                >
                  <CheckCircle2 /> {t("maintenance.done")}
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("common.delete")}
                  onClick={() =>
                    del.mutate(m.id, {
                      onSuccess: () => toast.undo(t("common.deleted", { name: m.title }), () => restore.mutate(m)),
                      onError: toast.error,
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <TaskDialog task={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
