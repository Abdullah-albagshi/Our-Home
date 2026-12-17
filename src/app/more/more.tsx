"use client";

import {
  CalendarClock,
  ChevronRight,
  ChartPie,
  CookingPot,
  Download,
  FileBadge,
  History,
  PiggyBank,
  Refrigerator,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { ExportDialog } from "@/components/ExportDialog";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const LINKS: { href: string; icon: LucideIcon; key: string }[] = [
  { href: "/warranties", icon: ShieldCheck, key: "tabs.warranties" },
  { href: "/documents", icon: FileBadge, key: "docs.title" },
  { href: "/bills", icon: CalendarClock, key: "bills.title" },
  { href: "/maintenance", icon: Wrench, key: "maintenance.title" },
  { href: "/report", icon: ChartPie, key: "report.title" },
  { href: "/budgets", icon: PiggyBank, key: "budgets.title" },
  { href: "/recurring", icon: Repeat, key: "recurring.title" },
  { href: "/pantry", icon: Refrigerator, key: "pantry.title" },
  { href: "/meals", icon: CookingPot, key: "meals.title" },
  { href: "/history", icon: History, key: "tabs.history" },
  { href: "/settings", icon: Settings, key: "tabs.settings" },
];

export default function MorePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [exporting, setExporting] = useState(false);

  return (
    <>
      <PageHeader title={t("tabs.more")} />
      <form
        className="relative mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/search?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          enterKeyHint="search"
          placeholder={t("search.placeholder")}
          className="ps-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => !q && router.prefetch("/search")}
        />
      </form>
      <Card className="gap-0 py-1">
        <ul className="divide-y">
          {LINKS.map(({ href, icon: Icon, key }) => (
            <li key={href}>
              <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary active:bg-secondary">
                <span className="rounded-lg bg-primary/12 p-2 text-primary">
                  <Icon className="size-4" />
                </span>
                <span className="flex-1">{t(key)}</span>
                <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setExporting(true)}
              className="flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-secondary"
            >
              <span className="rounded-lg bg-primary/12 p-2 text-primary">
                <Download className="size-4" />
              </span>
              <span className="flex-1">{t("export.title")}</span>
              <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
            </button>
          </li>
        </ul>
      </Card>
      <ExportDialog open={exporting} onClose={() => setExporting(false)} />
    </>
  );
}
