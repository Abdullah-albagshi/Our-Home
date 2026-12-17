"use client";

import { Check, Moon, Palette, Smartphone, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AccountSettings } from "@/components/AccountSettings";
import { ApplePaySettings } from "@/components/ApplePaySettings";
import { HomeSettings } from "@/components/HomeSettings";
import { NotificationSettings } from "@/components/NotificationSettings";
import { SiriWidgetSettings } from "@/components/SiriWidgetSettings";
import { PageHeader } from "@/components/AppShell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import type { AppLocale } from "@/lib/i18n";
import { useAppStore } from "@/lib/store";
import { AUTO_DARK, AUTO_LIGHT, THEMES, themeById } from "@/lib/themes";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { t } = useTranslation();
  const { locale, setLocale, theme, setTheme } = useAppStore();
  const email = useAuth((s) => s.session?.user.email);

  return (
    <>
      <PageHeader back="/more" title={t("tabs.settings")} subtitle={email} />
      <div className="grid gap-4">
        <AccountSettings />

        <Card>
          <CardHeader className="flex items-center gap-2 font-semibold">
            <Palette className="size-4" /> {t("settings.theme")}
          </CardHeader>
          <CardContent>
            <div role="radiogroup" aria-label={t("settings.theme")} className="grid grid-cols-3 gap-2">
              <button
                type="button"
                role="radio"
                aria-checked={theme === "auto"}
                onClick={() => setTheme("auto")}
                className={cn(
                  "relative flex flex-col items-center gap-2 rounded-lg border p-3 text-sm transition-colors",
                  theme === "auto" ? "border-primary ring-2 ring-primary/40" : "hover:bg-secondary",
                )}
              >
                <span className="flex h-10 w-full overflow-hidden rounded-md border">
                  <span className="flex flex-1 items-center justify-center" style={{ background: themeById(AUTO_LIGHT).swatch[0] }}>
                    <Sun className="size-4" style={{ color: themeById(AUTO_LIGHT).swatch[1] }} />
                  </span>
                  <span className="flex flex-1 items-center justify-center" style={{ background: themeById(AUTO_DARK).swatch[0] }}>
                    <Moon className="size-4" style={{ color: themeById(AUTO_DARK).swatch[1] }} />
                  </span>
                </span>
                {t("settings.themes.auto")}
                {theme === "auto" && (
                  <Check className="absolute end-1.5 top-1.5 size-3.5 rounded-full bg-primary p-0.5 text-primary-foreground" />
                )}
              </button>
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

        <HomeSettings />

        <NotificationSettings />

        <ApplePaySettings />

        <SiriWidgetSettings />

        <Card>
          <CardHeader className="flex items-center gap-2 font-semibold">
            <Smartphone className="size-4" /> {t("settings.install")}
          </CardHeader>
          <CardContent className="grid gap-2 text-sm text-muted-foreground">
            <p>{t("settings.installIos")}</p>
            <p>{t("settings.installAndroid")}</p>
          </CardContent>
        </Card>

      </div>
    </>
  );
}
