"use client";

import {
  BookOpen,
  CalendarClock,
  CalendarDays,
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
  Share2,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { ExportDialog } from "@/components/ExportDialog";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/lib/format";
import { startGuides } from "@/lib/guide-seen";

type Item = { href: string; icon: LucideIcon; key: string };

const SECTIONS: { key: string; guide?: string; items: Item[] }[] = [
  {
    key: "moreMenu.food",
    guide: "more-food",
    items: [
      { href: "/pantry", icon: Refrigerator, key: "pantry.title" },
      { href: "/meals", icon: CookingPot, key: "meals.title" },
      { href: "/recurring", icon: Repeat, key: "recurring.title" },
    ],
  },
  {
    key: "moreMenu.money",
    items: [
      { href: "/calendar", icon: CalendarDays, key: "calendar.title" },
      { href: "/report", icon: ChartPie, key: "report.title" },
      { href: "/budgets", icon: PiggyBank, key: "budgets.title" },
      { href: "/bills", icon: CalendarClock, key: "bills.title" },
      { href: "/history", icon: History, key: "tabs.history" },
    ],
  },
  {
    key: "moreMenu.home",
    items: [
      { href: "/warranties", icon: ShieldCheck, key: "tabs.warranties" },
      { href: "/documents", icon: FileBadge, key: "docs.title" },
      { href: "/maintenance", icon: Wrench, key: "maintenance.title" },
      { href: "/todos/repeating", icon: Repeat, key: "taskRepeat.title" },
    ],
  },
];

const ROW = "flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-secondary active:bg-secondary";

function RowContent({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <span className="rounded-lg bg-primary/12 p-2 text-primary">
        <Icon className="size-4" />
      </span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
    </>
  );
}

function Section({ title, guide, children }: { title: string; guide?: string; children: React.ReactNode }) {
  return (
    <section data-guide={guide} className="grid gap-1.5">
      <h2 className="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
      <Card className="gap-0 py-1">
        <ul className="divide-y">{children}</ul>
      </Card>
    </section>
  );
}

/** "Our Home · Version 1.0.0 (a1b2c3d)" and the build day, so it's clear which deploy a phone runs. */
function AppVersion() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const commit = process.env.NEXT_PUBLIC_APP_COMMIT;
  const builtAt = process.env.NEXT_PUBLIC_BUILT_AT;
  return (
    <p className="mt-6 text-center text-xs text-muted-foreground">
      {t("appName")} · {t("update.version", { version: process.env.NEXT_PUBLIC_APP_VERSION })}
      {commit && <span dir="ltr"> ({commit})</span>}
      {builtAt && (
        <>
          <br />
          {t("update.built", { date: fmt.date(builtAt) })}
        </>
      )}
    </p>
  );
}

export default function MorePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [exporting, setExporting] = useState(false);

  function showGuides() {
    startGuides();
    toast.success(t("guide.restarted"));
  }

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
      <div className="grid gap-5">
        {SECTIONS.map((section) => (
          <Section key={section.key} title={t(section.key)} guide={section.guide}>
            {section.items.map(({ href, icon, key }) => (
              <li key={href}>
                <Link href={href} className={ROW}>
                  <RowContent icon={icon} label={t(key)} />
                </Link>
              </li>
            ))}
          </Section>
        ))}
        <Section title={t("moreMenu.app")}>
          <li>
            <button type="button" onClick={showGuides} className={ROW}>
              <RowContent icon={BookOpen} label={t("guide.open")} />
            </button>
          </li>
          <li>
            <Link href="/share" className={ROW}>
              <RowContent icon={Share2} label={t("moreMenu.share")} />
            </Link>
          </li>
          <li>
            <Link href="/settings" className={ROW}>
              <RowContent icon={Settings} label={t("tabs.settings")} />
            </Link>
          </li>
          <li>
            <button type="button" onClick={() => setExporting(true)} className={ROW}>
              <RowContent icon={Download} label={t("export.title")} />
            </button>
          </li>
        </Section>
      </div>
      <AppVersion />
      <ExportDialog open={exporting} onClose={() => setExporting(false)} />
    </>
  );
}
