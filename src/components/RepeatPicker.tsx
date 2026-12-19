"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TFunction } from "i18next";
import { REPEAT_PRESETS } from "@/lib/restock";

/**
 * How often something repeats: one of the preset day counts (every week, 2 weeks, month
 * by default), or every N days. With `allowOff`, null means it doesn't repeat.
 */
export function RepeatPicker({
  value,
  onChange,
  allowOff = false,
  presets = REPEAT_PRESETS,
}: {
  value: number | null;
  onChange: (days: number | null) => void;
  allowOff?: boolean;
  presets?: readonly number[];
}) {
  const { t } = useTranslation();
  const preset = value == null || presets.includes(value);
  const [custom, setCustom] = useState(!preset);
  const [text, setText] = useState(!preset && value ? String(value) : "");

  const chip = (on: boolean, label: string, onClick: () => void, key: string) => (
    <Button key={key} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} onClick={onClick}>
      {label}
    </Button>
  );

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("recurring.repeat")}>
        {allowOff &&
          chip(!custom && value == null, t("recurring.off"), () => {
            setCustom(false);
            onChange(null);
          }, "off")}
        {presets.map((d) =>
          chip(!custom && value === d, repeatLabel(t, d), () => {
            setCustom(false);
            onChange(d);
          }, String(d)),
        )}
        {chip(custom, t("recurring.custom"), () => {
          setCustom(true);
          const n = Number(text);
          if (Number.isInteger(n) && n > 0) onChange(n);
        }, "custom")}
      </div>
      {custom && (
        <label className="flex items-center gap-2 text-sm">
          <span>{t("recurring.everyLabel")}</span>
          <Input
            type="text"
            inputMode="numeric"
            aria-label={t("recurring.days")}
            placeholder="10"
            className="w-20 text-center"
            value={text}
            onChange={(e) => {
              const v = e.target.value.replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
              setText(v);
              const n = Number(v);
              if (Number.isInteger(n) && n > 0 && n <= 365) onChange(n);
            }}
          />
          <span>{t("recurring.days")}</span>
        </label>
      )}
    </div>
  );
}

/** "Every week", "Every 3 months", or "Every N days" for any other count. */
export function repeatLabel(t: TFunction, days: number): string {
  return t(`recurring.every.${days}`, { defaultValue: t("recurring.everyDays", { count: days }) });
}
