"use client";

import { CalendarDays, ListTodo, Loader2, Lock, Plus, Repeat, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { CommonTasksSheet } from "@/components/CommonTasksSheet";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { PriorityPicker, PriorityTag } from "@/components/Priority";
import { RepeatPicker } from "@/components/RepeatPicker";
import { TodoVisibility } from "@/components/TodoVisibility";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useUserId } from "@/lib/auth";
import { addDays, daysUntil, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { usePendingIds } from "@/lib/pending";
import { useDeleteRecurringTodo, useRecurringTodos, useSaveRecurringTodo, useTodoRepeatFor } from "@/lib/home-queries";
import { useMemberNames, useMembers } from "@/lib/queries";
import {
  sortTodos,
  useClearDoneTodos,
  useDeleteTodo,
  useSaveTodo,
  useTodos,
  useToggleTodo,
  type Todo,
  type TodoPriority,
} from "@/lib/todos";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { TASK_REPEAT_PRESETS } from "@/lib/restock";
import { toast } from "@/lib/toast";
import { cn, errorMessage } from "@/lib/utils";

type Filter = "open" | "mine" | "private" | "done";

/** To-dos also remind every morning while they are overdue. */
const TODO_REMIND_OPTIONS = [0, 1, 2, 3, 7, 14, 30];

/** `draft` prefills a new to-do (from something shared into the app); `onSaved` runs after saving. */
export function TodoDialog({
  todo,
  draft,
  onClose,
  onSaved,
}: {
  todo: Todo | null;
  draft?: { title: string; notes: string };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveTodo();
  const del = useDeleteTodo();
  const members = useMembers();
  const userId = useUserId();
  // Only whoever made a to-do can make it personal (or shared again).
  const canChangePrivacy = !todo || todo.created_by === userId;
  const [isPrivate, setIsPrivate] = useState(todo?.is_private ?? false);
  const [title, setTitle] = useState(todo?.title ?? draft?.title ?? "");
  const [notes, setNotes] = useState(todo?.notes ?? draft?.notes ?? "");
  const [due, setDue] = useState(todo?.due_date ?? "");
  const [assignee, setAssignee] = useState(todo?.assignee ?? "anyone");
  const [priority, setPriority] = useState<TodoPriority>(todo?.priority ?? 1);
  const [remind, setRemind] = useState<number[]>(todo?.remind_offsets ?? [...DEFAULT_REMINDERS.todos]);
  const rule = useTodoRepeatFor(todo?.title ?? "", todo?.is_private ?? false);
  const saveRule = useSaveRecurringTodo();
  const deleteRule = useDeleteRecurringTodo();
  const ruleDays = rule?.active ? rule.every_days : null;
  const [repeat, setRepeat] = useState<number | null>(ruleDays);

  /**
   * Creates, updates or removes the to-do's repeat rule. This to-do is the current
   * time, so a new or changed repeat counts the next one from its due date (or today).
   */
  function saveRepeat(values: {
    title: string;
    notes: string | null;
    due_date: string | null;
    assignee: string | null;
    priority: TodoPriority;
    is_private: boolean;
  }) {
    // Switching between personal and shared: the old rule goes, and a new one is made below.
    const privacyChanged = !!rule && rule.is_private !== values.is_private;
    if (repeat == null || privacyChanged) {
      // A paused rule shows as "Don't repeat" here; leave it for the Repeating page.
      if (rule?.active) deleteRule.mutate(rule.id, { onError: toast.error });
      if (repeat == null) return;
    }
    const keep = rule && !privacyChanged ? rule : undefined;
    const next_on = repeat === ruleDays && keep ? keep.next_on : addDays(values.due_date ?? todayISO(), repeat);
    saveRule.mutate(
      {
        id: keep?.id,
        is_private: values.is_private,
        title: values.title,
        notes: values.notes,
        assignee: values.assignee,
        priority: values.priority,
        every_days: repeat,
        next_on,
        active: true,
      },
      { onError: toast.error },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const values = {
      title: title.trim(),
      notes: notes.trim() || null,
      due_date: due || null,
      assignee: isPrivate || assignee === "anyone" ? null : assignee,
      priority,
      is_private: isPrivate,
    };
    await save.mutateAsync({
      id: todo?.id,
      previousAssignee: todo?.assignee ?? null,
      values: { ...values, remind_offsets: remind },
    });
    saveRepeat(values);
    onSaved?.();
    onClose();
  }

  const quickDates = [
    { label: t("todo.today"), value: todayISO() },
    { label: t("todo.tomorrow"), value: addDays(todayISO(), 1) },
    { label: t("todo.nextWeek"), value: addDays(todayISO(), 7) },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{todo ? t("todo.edit") : t("todo.new")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t("todo.title")} htmlFor="t-title">
            <Input
              id="t-title"
              required
              autoFocus={!todo}
              placeholder={t("todo.titlePlaceholder")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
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
          <Field label={t("todo.due")} htmlFor="t-due">
            <div className="flex flex-wrap gap-2">
              {quickDates.map((q) => (
                <Button
                  key={q.label}
                  type="button"
                  size="sm"
                  variant={due === q.value ? "default" : "secondary"}
                  onClick={() => setDue(due === q.value ? "" : q.value)}
                >
                  {q.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Input id="t-due" type="date" className="flex-1" value={due} onChange={(e) => setDue(e.target.value)} />
              {due && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setDue("")}>
                  {t("todo.noDate")}
                </Button>
              )}
            </div>
          </Field>
          {due && <RemindPicker value={remind} onChange={setRemind} options={TODO_REMIND_OPTIONS} />}
          <Field label={t("recurring.repeat")}>
            <RepeatPicker value={repeat} onChange={setRepeat} allowOff presets={TASK_REPEAT_PRESETS} />
          </Field>
          <Field label={t("priority.label")}>
            <PriorityPicker value={priority} onChange={setPriority} />
          </Field>
          <Field label={t("todo.notes")} htmlFor="t-notes">
            <Textarea id="t-notes" placeholder={t("ph.notes")} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {save.error && <p className="text-sm text-destructive">{errorMessage(save.error)}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {todo && (
              <Button
                loading={del.isPending}
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={async () => {
                  if (!confirm(t("common.confirmDelete"))) return;
                  await del.mutateAsync(todo.id);
                  onClose();
                }}
              >
                <Trash2 /> {t("common.delete")}
              </Button>
            )}
            <Button type="submit" disabled={!title.trim()} loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DueBadge({ date }: { date: string }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const days = daysUntil(date);
  const label =
    days < 0
      ? t("todo.overdue", { count: -days })
      : days === 0
        ? t("todo.today")
        : days === 1
          ? t("todo.tomorrow")
          : fmt.date(date);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        days < 0 && "font-medium text-destructive",
        days === 0 && "font-medium text-warning",
      )}
    >
      <CalendarDays className="size-3.5" /> {label}
    </span>
  );
}

function Row({
  todo,
  names,
  repeats,
  onOpen,
}: {
  todo: Todo;
  names: Map<string, string>;
  repeats: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const toggle = useToggleTodo();
  const saving = usePendingIds().has(todo.id);
  const who = todo.assignee ? names.get(todo.assignee) : null;
  const doneBy = todo.done_by ? names.get(todo.done_by) : null;
  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-lg border bg-card px-3 py-3",
        todo.priority === 2 && !todo.done && "border-s-4 border-s-destructive",
      )}
    >
      <Checkbox
        className="mt-0.5 size-5"
        checked={todo.done}
        aria-label={todo.title}
        onCheckedChange={() => toggle.mutate(todo)}
      />
      <button type="button" className="min-w-0 flex-1 text-start" onClick={onOpen}>
        <p className="flex items-start gap-2">
          <span
            dir="auto"
            className={cn("min-w-0 flex-1 text-start font-medium break-words", todo.done && "text-muted-foreground line-through")}
          >
            {todo.title}
          </span>
          {saving && <Loader2 className="mt-1 size-3.5 shrink-0 animate-spin text-primary" aria-label={t("common.saving")} />}
        </p>
        {todo.notes && !todo.done && (
          <p dir="auto" className="line-clamp-2 text-sm text-muted-foreground">
            {todo.notes}
          </p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {todo.done ? (
            doneBy && <span>{t("todo.doneBy", { name: doneBy })}</span>
          ) : (
            <>
              {todo.due_date && <DueBadge date={todo.due_date} />}
              {todo.is_private ? (
                <span className="inline-flex items-center gap-1">
                  <Lock className="size-3.5" /> {t("todo.onlyMe")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-3.5" />
                  <span dir="auto">{who ?? t("todo.anyone")}</span>
                </span>
              )}
              <PriorityTag priority={todo.priority} />
              {repeats && (
                <span className="inline-flex items-center gap-1">
                  <Repeat className="size-3.5" /> {t("recurring.repeats")}
                </span>
              )}
            </>
          )}
          <span>{t("todo.addedAt", { when: fmt.when(todo.created_at) })}</span>
        </p>
      </button>
    </li>
  );
}

export default function TodosPage() {
  const { t } = useTranslation();
  const userId = useUserId();
  const { data, isPending, error, refetch } = useTodos();
  const names = useMemberNames();
  const clear = useClearDoneTodos();
  const rules = useRecurringTodos();
  const repeating = new Set((rules.data ?? []).filter((r) => r.active).map((r) => r.title.trim().toLowerCase()));
  const [filter, setFilter] = useState<Filter>("open");
  const [editing, setEditing] = useState<Todo | "new" | null>(null);

  const open = sortTodos(data?.filter((x) => !x.done) ?? []);
  const mine = open.filter((x) => x.assignee === userId || !x.assignee);
  const personal = open.filter((x) => x.is_private);
  const done = (data?.filter((x) => x.done) ?? []).sort((a, b) => ((a.done_at ?? "") < (b.done_at ?? "") ? 1 : -1));
  const shown = { open, mine, private: personal, done }[filter];
  const overdue = open.filter((x) => x.due_date && x.due_date < todayISO()).length;

  return (
    <>
      <PageHeader
        title={t("tabs.todos")}
        subtitle={
          data
            ? overdue
              ? t("todo.summaryOverdue", { count: open.length, overdue })
              : t("todo.summary", { count: open.length })
            : undefined
        }
      />
      <div data-guide="todo-repeat" className="mb-3 flex gap-2">
        <Button asChild variant="secondary" size="sm" className="min-w-0 flex-1 shrink">
          <Link href="/todos/repeating">
            <Repeat /> <span className="truncate">{t("taskRepeat.manage")}</span>
            {rules.data && rules.data.length > 0 && <Badge variant="outline">{rules.data.length}</Badge>}
          </Link>
        </Button>
        <CommonTasksSheet className="min-w-0 flex-1 shrink" />
      </div>
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="mb-4">
        <TabsList className="w-full">
          <TabsTrigger value="open">
            {t("todo.filterOpen")} {open.length > 0 && <Badge variant="secondary">{open.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="mine">
            {t("todo.filterMine")} {mine.length > 0 && <Badge variant="secondary">{mine.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="private" aria-label={t("todo.filterPrivate")}>
            <Lock /> {personal.length > 0 && <Badge variant="secondary">{personal.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="done">{t("todo.filterDone")}</TabsTrigger>
        </TabsList>
      </Tabs>
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !shown.length ? (
        <EmptyState
          icon={ListTodo}
          title={
            filter === "done"
              ? t("todo.emptyDoneTitle")
              : filter === "private"
                ? t("todo.emptyPrivateTitle")
                : t("todo.emptyTitle")
          }
          subtitle={
            filter === "done"
              ? t("todo.emptyDoneSubtitle")
              : filter === "private"
                ? t("todo.privateHint")
                : t("todo.emptySubtitle")
          }
        />
      ) : (
        <div className="grid gap-3">
          <ul className="grid gap-2">
            {shown.map((todo) => (
              <Row
                key={todo.id}
                todo={todo}
                names={names}
                repeats={repeating.has(todo.title.trim().toLowerCase())}
                onOpen={() => setEditing(todo)}
              />
            ))}
          </ul>
          {filter === "done" && (
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-center text-muted-foreground"
              loading={clear.isPending}
              onClick={() => confirm(t("todo.clearDoneConfirm")) && clear.mutate()}
            >
              <Trash2 /> {t("todo.clearDone")}
            </Button>
          )}
        </div>
      )}
      <Button
        data-guide="todo-new"
        size="icon"
        className="fixed end-5 bottom-24 z-30 size-14 rounded-full shadow-lg"
        aria-label={t("todo.new")}
        onClick={() => setEditing("new")}
      >
        <Plus className="size-6" />
      </Button>
      {editing && (
        <TodoDialog
          key={editing === "new" ? "new" : editing.id}
          todo={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
