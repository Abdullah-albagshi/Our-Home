"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { signOut } from "@/lib/auth";
import { useCreateHousehold, useJoinHousehold } from "@/lib/queries";

/** First run: create the household, or join it with the code shown in the other person's Settings. */
export function HouseholdSetup() {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState("");
  const [homeName, setHomeName] = useState("");
  const [code, setCode] = useState("");
  const create = useCreateHousehold();
  const join = useJoinHousehold();
  const error = create.error ?? join.error;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" onClick={() => signOut()}>
          {t("auth.signOut")}
        </Button>
        <LanguageToggle />
      </div>
      <h1 className="text-center text-2xl font-bold">{t("setup.title")}</h1>
      <Field label={t("setup.yourName")} htmlFor="display-name">
        <Input id="display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </Field>
      <Card>
        <CardHeader className="font-semibold">{t("setup.createHome")}</CardHeader>
        <CardContent className="grid gap-3">
          <Field label={t("setup.homeName")} htmlFor="home-name">
            <Input id="home-name" value={homeName} onChange={(e) => setHomeName(e.target.value)} />
          </Field>
          <Button
            disabled={!displayName.trim() || !homeName.trim() || create.isPending}
            onClick={() => create.mutate({ name: homeName.trim(), displayName: displayName.trim() })}
          >
            {t("setup.create")}
          </Button>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">{t("setup.or")}</p>
      <Card>
        <CardHeader className="font-semibold">{t("setup.joinHome")}</CardHeader>
        <CardContent className="grid gap-3">
          <Field label={t("setup.joinCode")} htmlFor="join-code">
            <Input
              id="join-code"
              dir="ltr"
              className="uppercase tracking-widest"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <Button
            variant="secondary"
            disabled={!displayName.trim() || code.trim().length < 6 || join.isPending}
            onClick={() => join.mutate({ code: code.trim(), displayName: displayName.trim() })}
          >
            {t("setup.join")}
          </Button>
        </CardContent>
      </Card>
      {error && <p className="text-center text-sm text-destructive">{error.message}</p>}
    </main>
  );
}
