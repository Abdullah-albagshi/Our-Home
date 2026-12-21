"use client";

import { Lock, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Household (everyone sees it) or Only me (a personal to-do). */
export function TodoVisibility({
  isPrivate,
  onChange,
}: {
  isPrivate: boolean;
  onChange: (isPrivate: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Field label={t("todo.visibility")}>
      <Tabs value={isPrivate ? "private" : "shared"} onValueChange={(v) => onChange(v === "private")}>
        <TabsList className="w-full">
          <TabsTrigger value="shared">
            <Users /> {t("todo.shared")}
          </TabsTrigger>
          <TabsTrigger value="private">
            <Lock /> {t("todo.onlyMe")}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {isPrivate && <p className="text-xs text-muted-foreground">{t("todo.privateHint")}</p>}
    </Field>
  );
}
