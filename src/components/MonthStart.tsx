"use client";

import { CalendarCog } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSetMonthStart } from "@/lib/home-queries";
import { todayISO } from "@/lib/dates";
import { monthKey, monthLabel } from "@/lib/month";
import { useMonthStart } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** Names a spending month the way this home counts it. */
export function useMonthLabel() {
  const startDay = useMonthStart();
  const locale = useAppStore((s) => s.locale);
  return useCallback((key: string) => monthLabel(key, startDay, locale), [startDay, locale]);
}

function MonthStartDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const saved = useMonthStart();
  const save = useSetMonthStart();
  const [day, setDay] = useState(saved);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("monthStart.title")}</DialogTitle>
          <DialogDescription>{t("monthStart.intro")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-7 gap-1" role="radiogroup" aria-label={t("monthStart.title")}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={d === day}
              onClick={() => setDay(d)}
              className={cn(
                "h-10 rounded-lg text-sm tabular-nums transition active:scale-90",
                d === day ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-secondary",
              )}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="rounded-lg bg-secondary/60 p-3 text-sm" aria-live="polite">
          <p className="text-muted-foreground">{t("monthStart.current")}</p>
          <p className="font-semibold">{monthLabel(monthKey(todayISO(), day), day, locale)}</p>
          {day > 28 && <p className="mt-1 text-xs text-muted-foreground">{t("monthStart.short")}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            loading={save.isPending}
            onClick={() =>
              save.mutate(day, {
                onSuccess: () => {
                  toast.success(t("common.saved"));
                  onClose();
                },
                onError: toast.error,
              })
            }
          >
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Salary day: 27", opening the picker. The setting is shared by the whole home. */
export function MonthStartButton({ className }: { className?: string }) {
  const { t } = useTranslation();
  const day = useMonthStart();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size="sm" variant="outline" className={className} onClick={() => setOpen(true)}>
        <CalendarCog /> {day === 1 ? t("monthStart.set") : t("monthStart.button", { day })}
      </Button>
      {open && <MonthStartDialog onClose={() => setOpen(false)} />}
    </>
  );
}
