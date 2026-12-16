"use client";

import { Home } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeBackdrop } from "@/components/ThemeDecor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { signIn, signUp } from "@/lib/auth";
import { errorMessage } from "@/lib/utils";

export function AuthScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "in") await signIn(email, password);
      else {
        const { needsConfirmation } = await signUp(email, password);
        if (needsConfirmation) {
          setMessage(t("auth.checkEmail"));
          setMode("in");
        }
      }
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <ThemeBackdrop />
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="rounded-2xl bg-primary p-3 text-primary-foreground">
          <Home className="size-8" />
        </div>
        <h1 className="text-2xl font-bold">{t("appName")}</h1>
        <p className="text-sm text-muted-foreground">{t("auth.tagline")}</p>
      </div>
      <Card>
        <CardHeader className="text-lg font-semibold">{mode === "in" ? t("auth.signIn") : t("auth.signUp")}</CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <Field label={t("auth.email")} htmlFor="email">
              <Input id="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={t("auth.password")} htmlFor="password">
              <Input
                id="password"
                type="password"
                dir="ltr"
                minLength={6}
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {message && <p className="text-sm text-warning">{message}</p>}
            <Button type="submit" disabled={busy}>
              {mode === "in" ? t("auth.signIn") : t("auth.signUp")}
            </Button>
            <Button type="button" variant="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? t("auth.noAccount") : t("auth.haveAccount")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
