"use client";

import { Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PRIORITIES, priorityKey, type Priority } from "@/lib/priority";
import { cn } from "@/lib/utils";

/** Three-way picker: Urgent / Normal / Whenever. */
export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  const { t } = useTranslation();
  return (
    <Tabs value={String(value)} onValueChange={(v) => onChange(Number(v) as Priority)}>
      <TabsList className="w-full">
        {PRIORITIES.map((p) => (
          <TabsTrigger key={p} value={String(p)}>
            {p === 2 && <Flag className="fill-destructive text-destructive" />}
            {t(priorityKey[p])}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

/** Small label shown on a row; nothing for Normal. */
export function PriorityTag({ priority, className }: { priority: Priority; className?: string }) {
  const { t } = useTranslation();
  if (priority === 1) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1",
        priority === 2 ? "font-medium text-destructive" : "text-muted-foreground",
        className,
      )}
    >
      {priority === 2 && <Flag className="size-3.5 fill-destructive" />}
      {t(priorityKey[priority])}
    </span>
  );
}

/** Compact priority button for tight rows; opens a menu with the three choices. */
export function PriorityMenu({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          className={cn("shrink-0", value === 2 && "text-destructive", value === 0 && "text-muted-foreground")}
          aria-label={t("priority.label")}
        >
          <Flag className={cn(value === 2 && "fill-destructive")} /> {t(priorityKey[value])}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={String(value)} onValueChange={(v) => onChange(Number(v) as Priority)}>
          {PRIORITIES.map((p) => (
            <DropdownMenuRadioItem key={p} value={String(p)}>
              {t(priorityKey[p])}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
