"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseAmount } from "@/lib/amount";
import { cn } from "@/lib/utils";

/** Quantity as text so "1.5" (kg) can be typed; − / + step by one and never go below 1. */
export function QtyStepper({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const n = parseAmount(value) ?? 1;
  const step = (d: number) => onChange(String(Math.max(1, Math.round((n + d) * 100) / 100)));
  return (
    <div className={cn("flex shrink-0 items-center rounded-md border bg-card", className)}>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t("grocery.less")} disabled={n <= 1} onClick={() => step(-1)}>
        <Minus />
      </Button>
      <Input
        type="text"
        inputMode="decimal"
        aria-label={t("grocery.qty")}
        placeholder={t("grocery.qtyPlaceholder")}
        className="h-9 w-11 border-0 bg-transparent px-0 text-center shadow-none focus-visible:ring-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
      />
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t("grocery.moreQty")} onClick={() => step(1)}>
        <Plus />
      </Button>
    </div>
  );
}
