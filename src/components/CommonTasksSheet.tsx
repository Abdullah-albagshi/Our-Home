"use client";

import { Check, ListPlus, Loader2, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { repeatLabel } from "@/components/RepeatPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { todayISO } from "@/lib/dates";
import { useRecurringTodos, useRestockTodosNow, useSaveRecurringTodo } from "@/lib/home-queries";
import { COMMON_TASKS, searchTasks, TASK_CATEGORIES, type TaskCategoryId } from "@/lib/task-catalog";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * Browse common household tasks (watering plants, AC filters, taking out the trash…),
 * tick several and add them as repeating to-dos with their suggested repeat. Each one is
 * due today, so it shows on the list straight away, then comes back on its own.
 * Titles are added in the app's current language.
 */
export function CommonTasksSheet({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const rules = useRecurringTodos();
  const save = useSaveRecurringTodo();
  const restock = useRestockTodosNow();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<TaskCategoryId>(TASK_CATEGORIES[0].id);
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const ar = i18n.language === "ar";
  const repeating = useMemo(() => new Set((rules.data ?? []).map((r) => r.title.trim().toLowerCase())), [rules.data]);

  const isRepeating = (task: (typeof COMMON_TASKS)[number]) => repeating.has(task.en.toLowerCase()) || repeating.has(task.ar);
  const items = filter.trim() ? searchTasks(filter) : COMMON_TASKS.filter((c) => c.category === category);

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addPicked() {
    setSaving(true);
    try {
      const chosen = COMMON_TASKS.filter((c) => picked.has(c.id));
      for (const task of chosen) {
        await save.mutateAsync({
          title: ar ? task.ar : task.en,
          every_days: task.every_days,
          next_on: todayISO(),
          priority: 1,
          active: true,
        });
      }
      await restock.mutateAsync();
      toast.success(t("taskRepeat.added", { count: chosen.length }));
      setPicked(new Set());
      setFilter("");
      setOpen(false);
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" className={className} onClick={() => setOpen(true)}>
        <Sparkles /> <span className="truncate">{t("taskRepeat.common")}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-3 p-4">
          <DialogHeader>
            <DialogTitle>{t("taskRepeat.commonTitle")}</DialogTitle>
            <DialogDescription>{t("taskRepeat.commonHint")}</DialogDescription>
          </DialogHeader>

          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="ps-9" placeholder={t("taskRepeat.search")} value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>

          {!filter.trim() && (
            <div className="-mx-4 flex min-w-0 shrink-0 touch-pan-x snap-x gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TASK_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={(e) => {
                    setCategory(c.id);
                    e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
                  }}
                  className={cn(
                    "h-9 shrink-0 snap-start rounded-full border px-3 text-sm leading-none whitespace-nowrap",
                    category === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                  )}
                >
                  {c.emoji} {ar ? c.ar : c.en}
                </button>
              ))}
            </div>
          )}

          <ul className="-mx-1 grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain px-1">
            {items.map((task) => {
              const selected = picked.has(task.id);
              const already = isRepeating(task);
              return (
                <li key={task.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={already}
                    onClick={() => toggle(task.id)}
                    className={cn(
                      "relative flex h-full w-full min-w-0 items-center gap-2 rounded-lg border p-1.5 text-start transition-colors disabled:opacity-60",
                      selected ? "border-primary bg-primary/10" : "bg-card enabled:hover:bg-accent",
                    )}
                  >
                    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-2xl leading-none">
                      {task.emoji}
                    </span>
                    <span
                      className={cn(
                        "absolute end-1.5 top-1.5 flex size-4 items-center justify-center rounded border bg-card",
                        selected && "border-primary bg-primary text-primary-foreground",
                      )}
                    >
                      {selected && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1 pe-4">
                      <span className="block text-sm leading-snug">{ar ? task.ar : task.en}</span>
                      <span className="block text-xs text-muted-foreground">{repeatLabel(t, task.every_days)}</span>
                      {already && <span className="block text-xs text-primary">{t("taskRepeat.already")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <Button onClick={addPicked} disabled={!picked.size} loading={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <ListPlus />}
            {t("taskRepeat.add", { count: picked.size })}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
