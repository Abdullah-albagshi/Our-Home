"use client";

import { Check, Copy, KeyRound, Smartphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useFormat } from "@/lib/format";
import { useApiTokens, useCreateApiToken, useRevokeApiToken } from "@/lib/queries";
import { errorMessage } from "@/lib/utils";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={async () => {
        await navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check /> : <Copy />}
    </Button>
  );
}

export function Code({ children }: { children: string }) {
  return (
    <div className="flex min-w-0 items-start gap-1 rounded-md bg-secondary ps-3">
      {/* Wraps anywhere so long URLs and keys never push the page wider than the phone. */}
      <code dir="ltr" className="min-w-0 flex-1 py-2 text-start text-xs break-all whitespace-pre-wrap">
        {children}
      </code>
      <CopyButton text={children} label="Copy" />
    </div>
  );
}

/** Settings card: personal keys for the iPhone Shortcut, and how to set the automation up. */
export function ApplePaySettings() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const tokens = useApiTokens();
  const create = useCreateApiToken();
  const revoke = useRevokeApiToken();
  const [newKey, setNewKey] = useState<string | null>(null);
  // The Shortcut runs on the phone, so it needs the public https address, never a dev one.
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const endpoint = `${origin}/api/shortcut/purchase`;
  const isLocal = /^https?:\/\/(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin) || origin.startsWith("http:");
  const active = tokens.data?.filter((k) => !k.revoked_at) ?? [];

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 font-semibold">
        <Smartphone className="size-4" /> {t("applePay.title")}
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4 text-sm break-words">
        <p className="text-muted-foreground">{t("applePay.intro")}</p>

        {/* Keys */}
        <div className="grid gap-2">
          {newKey ? (
            <div className="grid gap-2 rounded-lg border border-primary p-3">
              <p className="font-medium">{t("applePay.newKeyTitle")}</p>
              <p className="text-muted-foreground">{t("applePay.newKeyOnce")}</p>
              <Code>{newKey}</Code>
              <Button type="button" variant="secondary" size="sm" className="justify-self-start" onClick={() => setNewKey(null)}>
                {t("applePay.done")}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              className="h-auto justify-self-stretch whitespace-normal py-2 sm:justify-self-start"
              disabled={create.isPending}
              onClick={async () => setNewKey(await create.mutateAsync("iPhone"))}
            >
              <KeyRound /> {t("applePay.createKey")}
            </Button>
          )}
          {create.error && <p className="text-destructive">{errorMessage(create.error)}</p>}
          {active.length > 0 && (
            <ul className="grid gap-1">
              {active.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5">
                  <span className="min-w-0">
                    <span className="font-medium">{k.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {k.last_used_at
                        ? t("applePay.lastUsed", { date: fmt.date(k.last_used_at.slice(0, 10)) })
                        : t("applePay.neverUsed")}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    disabled={revoke.isPending}
                    onClick={() => confirm(t("applePay.revokeConfirm")) && revoke.mutate(k.id)}
                  >
                    <Trash2 /> {t("applePay.revoke")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Setup steps */}
        <details className="min-w-0 rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">{t("applePay.howTo")}</summary>
          {isLocal && <p className="mt-2 text-warning">{t("applePay.needsDeploy")}</p>}
          <ol className="mt-3 grid min-w-0 list-decimal gap-2 ps-5 text-muted-foreground">
            <li>{t("applePay.step1")}</li>
            <li>{t("applePay.step2")}</li>
            <li>{t("applePay.step3")}</li>
            <li>{t("applePay.step4")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("applePay.step5")}
              <Code>{endpoint}</Code>
            </li>
            <li>{t("applePay.step6")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("applePay.step7")}
              <Code>{"Bearer " + (newKey ?? "hk_…")}</Code>
            </li>
            <li>
              {t("applePay.step8")}
              <ul className="mt-1 grid list-disc gap-0.5 ps-5 text-xs break-words" dir="ltr">
                <li>amount → Shortcut Input › Amount</li>
                <li>merchant → Shortcut Input › Merchant</li>
                <li>card → Shortcut Input › Card or Pass</li>
              </ul>
            </li>
            <li>
              {t("applePay.step9")}
              <ul className="mt-1 grid list-disc gap-0.5 ps-5 text-xs break-words" dir="ltr">
                <li>location → Current Location</li>
                <li>latitude → Current Location › Latitude</li>
                <li>longitude → Current Location › Longitude</li>
              </ul>
            </li>
            <li>{t("applePay.step10")}</li>
          </ol>
        </details>
      </CardContent>
    </Card>
  );
}
