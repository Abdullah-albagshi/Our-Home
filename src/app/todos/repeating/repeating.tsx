"use client";

import { Lock, Plus, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { CommonTasksSheet } from "@/components/CommonTasksSheet";
import { Field } from "@/components/Field";
import { PriorityPicker, PriorityTag } from "@/components/Priority";
import { RepeatPicker, repeatLabel } from "@/components/RepeatPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Switch } from "@/components/Switch";
import { TodoVisibility } from "@/components/TodoVisibility";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserId } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import type { RecurringTodo } from "@/lib/home-types";
import { useDeleteRecurringTodo, useRecurringTodos, useRestockTodosNow, useSaveRecurringTodo } from "@/lib/home-queries";
import type { Priority } from "@/lib/priority";
import { useMemberNames, useMembers } from "@/lib/queries";
import { TASK_REPEAT_PRESETS } from "@/lib/restock";
import { matchTask } from "@/lib/task-catalog";
import { toast } from "@/lib/toast";

function RepeatingTaskDialog({ item, onClose }: { item: RecurringTodo | null; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveRecurringTodo();
  const restock = useRestockTodosNow();
  const members = useMembers();
  const [title, setTitle] = useState(item?.title ?? "");
  const [every, setEvery] = useState<number | null>(item?.every_days ?? 7);
  const [next, setNext] = useState(item?.next_on ?? todayISO());
  const [priority, setPriority] = useState<Priority>(item?.priority ?? 1);
  const [assignee, setAssignee] = useState(item?.assignee ?? "anyone");
  const userId = useUserId();
  const canChangePrivacy = !item || item.created_by === userId;
  const [isPrivate, setIsPrivate] = useState(item?.is_private ?? false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !every || !next) return;
    save.mutate(
      {
        id: item?.id,
        title: title.trim(),
        every_days: every,
        next_on: next,
        priority,
        assignee: isPrivate || assignee === "anyone" ? null : assignee,
        is_private: isPrivate,
        active: item?.active ?? true,
      },
      {
        onSuccess: () => {
          toast.success(t("common.saved"));
          // Due today: put it on the to-do list now rather than at the next app open.
          if (next <= todayISO()) restock.mutate();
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
            <DialogTitle>{item ? t("taskRepeat.edit") : t("taskRepeat.new")}</DialogTitle>
            <DialogDescription>{t("taskRepeat.dialogHint")}</DialogDescription>
          </DialogHeader>
          <Field label={t("todo.title")} htmlFor="rt-title">
            <Input
              id="rt-title"
              required
              autoComplete="off"
              placeholder={t("taskRepeat.placeholder")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label={t("recurring.repeat")}>
            <RepeatPicker value={every} onChange={setEvery} presets={TASK_REPEAT_PRESETS} />
          </Field>
          <Field label={t("taskRepeat.nextLabel")} htmlFor="rt-next">
            <Input id="rt-next" type="date" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          {canChangePrivacy && <TodoVisibility isPrivate={isPrivate} onChange={setIsPrivate} />}
          {!isPrivate && (
            <Field label={t("todo.assignee")}>
              <Tabs value={assignee} onValueChange={setAssignee}>
                <TabsList className="h-auto w-full flex-wrap">
                  <TabsTrigger value="anyone">{t("todo.anyone")}</TabsTrigger>
                  {members.data?.map((m) => (
                    <TabsTrigger key={m.user_id} value={m.user_id} dir="auto">
                      {m.display_name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </Field>
          )}
          <Field label={t("priority.label")}>
            <PriorityPicker value={priority} onChange={setPriority} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!title.trim() || !every || !next} loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function RepeatingTasksPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const items = useRecurringTodos();
  const names = useMemberNames();
  const save = useSaveRecurringTodo();
  const del = useDeleteRecurringTodo();
  const [editing, setEditing] = useState<RecurringTodo | "new" | null>(null);

  return (
    <>
      <PageHeader
        back="/todos"
        title={t("taskRepeat.title")}
        subtitle={t("taskRepeat.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("taskRepeat.new")}>
            <Plus />
          </Button>
        }
      />
      <CommonTasksSheet className="mb-4 w-full" />
      {items.isPending ? (
        <LoadingState rows={3} />
      ) : items.isError ? (
        <ErrorState error={items.error} onRetry={() => items.refetch()} />
      ) : !items.data.length ? (
        <EmptyState
          icon={Repeat}
          title={t("taskRepeat.emptyTitle")}
          subtitle={t("taskRepeat.emptySubtitle")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("taskRepeat.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-2">
          {items.data.map((r) => {
            const who = r.assignee ? names.get(r.assignee) : null;
            return (
              <Card key={r.id} className="py-3">
                <CardContent className="flex items-center gap-3 px-4">
                  <span className="text-2xl" aria-hidden>
                    {matchTask(r.title)?.emoji ?? "🔁"}
                  </span>
                  <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setEditing(r)}>
                    <p dir="auto" className="truncate font-medium">
                      {r.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {repeatLabel(t, r.every_days)}
                      {" · "}
                      {r.active ? t("recurring.nextOn", { date: fmt.date(r.next_on) }) : t("recurring.paused")}
                      {r.is_private ? (
                        <>
                          {" · "}
                          <Lock className="inline size-3.5 align-[-2px]" /> {t("todo.onlyMe")}
                        </>
                      ) : (
                        who && (
                          <>
                            {" · "}
                            <bdi>{who}</bdi>
                          </>
                        )
                      )}
                    </p>
                    {r.priority !== 1 && <PriorityTag priority={r.priority} className="mt-1" />}
                  </button>
                  <Switch checked={r.active} label={t("recurring.active")} onChange={(active) => save.mutate({ id: r.id, active })} />
                  <Button size="icon-sm" variant="ghost" aria-label={t("common.delete")} onClick={() => del.mutate(r.id)}>
                    <Trash2 />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {editing && <RepeatingTaskDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
