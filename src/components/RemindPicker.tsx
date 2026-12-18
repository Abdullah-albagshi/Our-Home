"use client";

import { BellOff, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { normalizeOffsets, offsetLabelKey, REMIND_OPTIONS } from "@/lib/reminders";

/**
 * "Remind me" chips: pick any number of lead times, e.g. 1 month and 1 week before.
 * Picking none turns reminders off for that item.
 */
export function RemindPicker({
  value,
  onChange,
  options = REMIND_OPTIONS,
}: {
  value: number[];
  onChange: (offsets: number[]) => void;
  options?: readonly number[];
}) {
  const { t } = useTranslation();
  // Keep any saved lead time that is not one of the chips, so it is not lost silently.
  const shown = normalizeOffsets([...options, ...value]).reverse();
  const toggle = (d: number) =>
    onChange(normalizeOffsets(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]));

  return (
    <Field label={t("remind.label")}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("remind.label")}>
        {shown.map((d) => {
          const on = value.includes(d);
          const { key, count } = offsetLabelKey(d);
          return (
            <Button
              key={d}
              type="button"
              size="xs"
              variant={on ? "default" : "outline"}
              aria-pressed={on}
              onClick={() => toggle(d)}
            >
              {on && <Check />}
              {t(key, { count })}
            </Button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {value.length ? (
          t("remind.summary", { count: value.length })
        ) : (
          <span className="inline-flex items-center gap-1">
            <BellOff className="size-3.5" /> {t("remind.none")}
          </span>
        )}
      </p>
    </Field>
  );
}
