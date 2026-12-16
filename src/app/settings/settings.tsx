"use client";

import { Check, Copy, LogOut, Palette, Smartphone, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplePaySettings } from "@/components/ApplePaySettings";
import { NotificationSettings } from "@/components/NotificationSettings";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signOut, useAuth } from "@/lib/auth";
import type { AppLocale } from "@/lib/i18n";
import { useHousehold, useMembers } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { t } = useTranslation();
  const { locale, setLocale, theme, setTheme } = useAppStore();
  const household = useHousehold();
  const members = useMembers();
  const email = useAuth((s) => s.session?.user.email);

  return (
    <>
      <PageHeader title={t("tabs.settings")} subtitle={email} />
      <div className="grid gap-4">
        <Card>
          <CardHeader className="flex items-center gap-2 font-semibold">
            <Palette className="size-4" /> {t("settings.theme")}
          </CardHeader>
          <CardContent>
            <div role="radiogroup" aria-label={t("settings.theme")} className="grid grid-cols-3 gap-2">
              {THEMES.map((th) => {
                const selected = th.id === theme;
                return (
                  <button
                    key={th.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(th.id)}
                    className={cn(
                      "relative flex flex-col items-center gap-2 rounded-lg border p-3 text-sm transition-colors",
                      selected ? "border-primary ring-2 ring-primary/40" : "hover:bg-secondary",
                    )}
                  >
                    <span
                      className="flex h-10 w-full items-center justify-center gap-1 rounded-md border"
                      style={{ background: th.swatch[0] }}
                    >
                      <span className="size-4 rounded-full" style={{ background: th.swatch[1] }} />
                      <span className="size-4 rounded-full" style={{ background: th.swatch[2] }} />
                    </span>
                    {t(`settings.themes.${th.id}`)}
                    {selected && (
                      <Check className="absolute end-1.5 top-1.5 size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground" />
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="font-semibold">{t("settings.language")}</CardHeader>
          <CardContent>
            <Tabs value={locale} onValueChange={(v) => setLocale(v as AppLocale)}>
              <TabsList className="w-full">
                <TabsTrigger value="ar">العربية</TabsTrigger>
                <TabsTrigger value="en">English</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="font-semibold">
            {t("settings.home")}: <span dir="auto">{household.name}</span>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">{t("settings.shareCode")}</p>
              <div className="flex items-center gap-2">
                <code dir="ltr" className="rounded-md bg-secondary px-3 py-2 text-lg font-bold tracking-[0.3em]">
                  {household.join_code}
                </code>
                <Button variant="ghost" size="icon" onClick={() => navigator.clipboard?.writeText(household.join_code)}>
                  <Copy />
                </Button>
              </div>
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Users className="size-4" /> {t("settings.members")}
              </p>
              <ul className="grid gap-1">
                {members.data?.map((m) => (
                  <li key={m.user_id} dir="auto" className="text-start">
                    {m.display_name}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <NotificationSettings />

        <ApplePaySettings />

        <Card>
          <CardHeader className="flex items-center gap-2 font-semibold">
            <Smartphone className="size-4" /> {t("settings.install")}
          </CardHeader>
          <CardContent className="grid gap-2 text-sm text-muted-foreground">
            <p>{t("settings.installIos")}</p>
            <p>{t("settings.installAndroid")}</p>
          </CardContent>
        </Card>

        <Button variant="outline" onClick={() => signOut()}>
          <LogOut /> {t("auth.signOut")}
        </Button>
      </div>
    </>
  );
}
