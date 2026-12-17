"use client";

import { DoorOpen, HousePlus, Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeBackdrop } from "@/components/ThemeDecor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signOut, useAuth } from "@/lib/auth";
import { clearPendingJoinCode, pendingJoinCode } from "@/lib/invite";
import { useCreateHousehold, useJoinHousehold } from "@/lib/queries";
import { useOnboarding } from "@/components/Onboarding";

/** First run: create the household, or join it with the code or invite link from the other person. */
export function HouseholdSetup() {
  const { t } = useTranslation();
  const metaName = useAuth((s) => (s.session?.user.user_metadata?.full_name as string | undefined) ?? "");
  const [displayName, setDisplayName] = useState(metaName);
  const [homeName, setHomeName] = useState("");
  const [code, setCode] = useState(pendingJoinCode);
  const [mode, setMode] = useState<"create" | "join">(() => (pendingJoinCode() ? "join" : "create"));
  const create = useCreateHousehold();
  const join = useJoinHousehold();
  const startTour = useOnboarding((s) => s.start);
  const error = mode === "create" ? create.error : join.error;
  const busy = create.isPending || join.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const onSuccess = () => {
      clearPendingJoinCode();
      startTour();
    };
    if (mode === "create") create.mutate({ name: homeName.trim(), displayName: displayName.trim() }, { onSuccess });
    else join.mutate({ code: code.trim(), displayName: displayName.trim() }, { onSuccess });
  }

  const canSubmit =
    !!displayName.trim() && (mode === "create" ? !!homeName.trim() : code.trim().length === 6) && !busy;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <ThemeBackdrop />
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" onClick={() => signOut()}>
          <LogOut className="rtl:rotate-180" /> {t("auth.signOut")}
        </Button>
        <LanguageToggle />
      </div>
      <div className="text-center">
        <h1 className="text-2xl font-semibold">{t("setup.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("setup.subtitle")}</p>
      </div>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
        <CardHeader>
          <Tabs value={mode} onValueChange={(v) => setMode(v as "create" | "join")}>
            <TabsList className="w-full">
              <TabsTrigger value="create">
                <HousePlus /> {t("setup.createHome")}
              </TabsTrigger>
              <TabsTrigger value="join">
                <DoorOpen /> {t("setup.joinHome")}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <Field label={t("setup.yourName")} htmlFor="display-name">
              <Input
                id="display-name" placeholder={t("ph.yourName")}
                autoComplete="given-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </Field>
            {mode === "create" ? (
              <Field label={t("setup.homeName")} htmlFor="home-name">
                <Input
                  id="home-name"
                  placeholder={t("setup.homeNamePlaceholder")}
                  value={homeName}
                  onChange={(e) => setHomeName(e.target.value)}
                />
              </Field>
            ) : (
              <Field label={t("setup.joinCode")} htmlFor="join-code">
                <Input
                  id="join-code" placeholder={t("ph.joinCode")}
                  autoCapitalize="characters"
                  className="text-center text-lg font-semibold uppercase tracking-[0.4em]"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <p className="text-xs text-muted-foreground">{t("setup.joinHint")}</p>
              </Field>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {/invalid code/i.test(error.message) ? t("setup.badCode") : error.message}
              </p>
            )}
            <Button type="submit" size="lg" disabled={!canSubmit}>
              {busy && <Loader2 className="animate-spin" />}
              {mode === "create" ? t("setup.create") : t("setup.join")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
