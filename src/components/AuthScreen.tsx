"use client";

import { ArrowLeft, ArrowRight, Home, KeyRound, Loader2, Mail } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { LanguageToggle } from "@/components/LanguageToggle";
import { PasswordInput } from "@/components/PasswordInput";
import { ThemeBackdrop } from "@/components/ThemeDecor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  authErrorKey,
  googleEnabled,
  sendEmailCode,
  sendPasswordReset,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  updatePassword,
  useAuth,
  verifyEmailCode,
} from "@/lib/auth";
import { rememberMe, setRememberMe } from "@/lib/supabase";
import { errorMessage } from "@/lib/utils";

type Mode = "signin" | "signup" | "code" | "forgot" | "verify";

function useAuthError() {
  const { t } = useTranslation();
  return (err: unknown) => {
    const key = authErrorKey(err);
    return key ? t(key) : errorMessage(err);
  };
}

function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <ThemeBackdrop />
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="rounded-2xl bg-primary p-3 text-primary-foreground shadow-lg shadow-primary/25">
          <Home className="size-8" />
        </div>
        <h1 className="text-2xl font-bold">{t("appName")}</h1>
        <p className="max-w-xs text-sm text-muted-foreground">{t("auth.tagline")}</p>
      </div>
      {children}
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}

export function AuthScreen() {
  const { t } = useTranslation();
  const toMessage = useAuthError();
  const [mode, setMode] = useState<Mode>("signin");
  const [verifyKind, setVerifyKind] = useState<"signin" | "recovery">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(rememberMe);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function go(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setRememberMe(remember);
    void run(async () => {
      const addr = email.trim();
      if (mode === "signin") await signIn(addr, password);
      else if (mode === "signup") {
        const { needsConfirmation } = await signUp(addr, password, name.trim() || undefined);
        if (needsConfirmation) {
          setVerifyKind("signin");
          setMode("verify");
          setNotice(t("auth.checkEmail", { email: addr }));
        }
      } else if (mode === "code") {
        await sendEmailCode(addr);
        setVerifyKind("signin");
        setMode("verify");
        setNotice(t("auth.codeSent", { email: addr }));
      } else if (mode === "forgot") {
        await sendPasswordReset(addr);
        setVerifyKind("recovery");
        setMode("verify");
        setNotice(t("auth.resetSent", { email: addr }));
      } else if (mode === "verify") {
        if (verifyKind === "recovery") useAuth.getState().setRecovering(true);
        try {
          await verifyEmailCode(addr, code.trim(), verifyKind);
        } catch (err) {
          useAuth.getState().setRecovering(false);
          throw err;
        }
      }
    });
  }

  const resend = () =>
    run(async () => {
      if (verifyKind === "recovery") await sendPasswordReset(email.trim());
      else await sendEmailCode(email.trim());
      setNotice(t("auth.resent"));
    });

  const submitLabel = {
    signin: t("auth.signIn"),
    signup: t("auth.signUp"),
    code: t("auth.sendCode"),
    forgot: t("auth.sendReset"),
    verify: verifyKind === "recovery" ? t("auth.continue") : t("auth.verify"),
  }[mode];

  const emailField = (
    <Field label={t("auth.email")} htmlFor="email">
      <Input
        id="email"
        type="email"
        dir="ltr"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        required
        readOnly={mode === "verify"}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
    </Field>
  );

  return (
    <Shell>
      <Card className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
        <CardContent className="grid gap-5">
          {mode === "signin" || mode === "signup" ? (
            <Tabs value={mode} onValueChange={(v) => go(v as Mode)}>
              <TabsList className="w-full">
                <TabsTrigger value="signin">{t("auth.signIn")}</TabsTrigger>
                <TabsTrigger value="signup">{t("auth.signUp")}</TabsTrigger>
              </TabsList>
            </Tabs>
          ) : (
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="icon" onClick={() => go("signin")} aria-label={t("auth.back")}>
                <ArrowLeft className="rtl:rotate-180" />
              </Button>
              <h2 className="text-lg font-semibold">
                {mode === "code" && t("auth.codeTitle")}
                {mode === "forgot" && t("auth.forgotTitle")}
                {mode === "verify" && t("auth.verifyTitle")}
              </h2>
            </div>
          )}

          {(mode === "code" || mode === "forgot") && (
            <p className="text-sm text-muted-foreground">{mode === "code" ? t("auth.codeIntro") : t("auth.forgotIntro")}</p>
          )}

          <form onSubmit={submit} className="grid gap-4">
            {mode === "signup" && (
              <Field label={t("auth.name")} htmlFor="name">
                <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            {emailField}
            {(mode === "signin" || mode === "signup") && (
              <Field label={t("auth.password")} htmlFor="password">
                <PasswordInput
                  id="password"
                  minLength={mode === "signup" ? 8 : 6}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  required
                  showStrength={mode === "signup"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            )}
            {mode === "verify" && (
              <Field label={t("auth.code")} htmlFor="code">
                <Input
                  id="code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,10}"
                  maxLength={10}
                  required
                  autoFocus
                  className="text-center text-xl font-semibold tracking-[0.5em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
              </Field>
            )}

            {mode === "signin" && (
              <div className="flex items-center justify-between gap-2">
                <Label className="flex items-center gap-2 font-normal">
                  <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
                  {t("auth.remember")}
                </Label>
                <Button type="button" variant="link" size="sm" className="px-0" onClick={() => go("forgot")}>
                  {t("auth.forgot")}
                </Button>
              </div>
            )}

            {notice && <p className="rounded-md bg-primary/10 p-3 text-sm text-foreground">{notice}</p>}
            {error && (
              <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {submitLabel}
              {!busy && <ArrowRight className="rtl:rotate-180" />}
            </Button>

            {mode === "verify" && (
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={resend}>
                {t("auth.resend")}
              </Button>
            )}
          </form>

          {(mode === "signin" || mode === "signup") && (
            <>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                {t("setup.or")}
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="grid gap-2">
                <Button type="button" variant="outline" onClick={() => go("code")}>
                  <Mail /> {t("auth.useCode")}
                </Button>
                {googleEnabled && (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => run(signInWithGoogle)}>
                    <GoogleIcon /> {t("auth.google")}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </Shell>
  );
}

/** Shown after a password-reset link or code: pick a new password before entering the app. */
export function NewPasswordScreen() {
  const { t } = useTranslation();
  const toMessage = useAuthError();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError(t("auth.errors.mismatch"));
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      useAuth.getState().setRecovering(false);
    } catch (err) {
      setError(toMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Card>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound className="size-5" /> {t("auth.newPasswordTitle")}
            </h2>
            <Field label={t("auth.newPassword")} htmlFor="new-password">
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                minLength={8}
                required
                showStrength
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label={t("auth.confirmPassword")} htmlFor="confirm-password">
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {t("auth.savePassword")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                useAuth.getState().setRecovering(false);
                void signOut();
              }}
            >
              {t("common.cancel")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Shell>
  );
}
