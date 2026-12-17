"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { daysUntil } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** "Overdue 3 days" / "Today" / "In 5 days", coloured by urgency. */
export function DueBadge({ date, soonDays = 7 }: { date: string; soonDays?: number }) {
  const { t } = useTranslation();
  const days = daysUntil(date);
  const label = days < 0 ? t("due.overdue", { count: -days }) : days === 0 ? t("due.today") : t("due.inDays", { count: days });
  return (
    <Badge
      variant="secondary"
      className={cn(
        days < 0 && "bg-destructive/15 text-destructive",
        days >= 0 && days <= soonDays && "bg-warning/15 text-warning",
      )}
    >
      {label}
    </Badge>
  );
}
