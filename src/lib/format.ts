"use client";

import { useMemo } from "react";
import { formatters } from "./i18n";
import { useAppStore } from "./store";

export function useFormat() {
  const locale = useAppStore((s) => s.locale);
  return useMemo(() => formatters(locale), [locale]);
}
