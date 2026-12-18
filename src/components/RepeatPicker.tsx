"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { REPEAT_PRESETS } from "@/lib/restock";

/**
 * How often a grocery comes back on the list: every week, 2 weeks, month, or every N days.
 * With `allowOff`, null means it doesn't repeat.
 */
export function RepeatPicker({
  value,
  onChange,
  allowOff = false,
}: {
  value: number | null;
  onChange: (days: number | null) => void;
  allowOff?: boolean;
}) {
  const { t } = useTranslation();
  const preset = value == null || (REPEAT_PRESETS as readonly number[]).includes(value);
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
        {REPEAT_PRESETS.map((d) =>
          chip(!custom && value === d, t(`recurring.every.${d}`), () => {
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
