"use client";

import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";

export function LanguageToggle() {
  const { locale, setLocale } = useAppStore();
  return (
    <Button variant="ghost" size="sm" onClick={() => setLocale(locale === "ar" ? "en" : "ar")}>
      <Languages /> {locale === "ar" ? "English" : "العربية"}
    </Button>
  );
}
