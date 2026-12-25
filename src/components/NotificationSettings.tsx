"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Send } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  currentSubscription,
  disablePush,
  enablePush,
  isIOS,
  isStandalone,
  notifyHousehold,
  pushSupported,
  VAPID_PUBLIC_KEY,
} from "@/lib/push/client";
import { useAppStore } from "@/lib/store";
import { db } from "@/lib/supabase";
import { errorMessage } from "@/lib/utils";

type Prefs = { id: string; notify_groceries: boolean; notify_todos: boolean; notify_warranties: boolean; notify_home: boolean; notify_chat: boolean };
const PREF_KEYS = ["notify_chat", "notify_groceries", "notify_todos", "notify_warranties", "notify_home"] as const;
const DEVICE_KEY = ["push-device"] as const;

/** This phone's subscription row, or null when notifications are off here. */
function useDevicePush() {
  return useQuery({
    queryKey: DEVICE_KEY,
    queryFn: async (): Promise<Prefs | null> => {
      const sub = await currentSubscription();
      if (!sub || Notification.permission !== "granted") return null;
      const { data, error } = await db()
        .from("push_subscriptions")
        .select("id, notify_groceries, notify_todos, notify_warranties, notify_home, notify_chat")
        .eq("endpoint", sub.endpoint)
        .maybeSingle();
      if (error) throw error;
      return data as Prefs | null;
    },
  });
}

export function NotificationSettings() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const client = useQueryClient();
  const device = useDevicePush();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const supported = pushSupported();
  const needsInstall = isIOS() && !isStandalone();
  const denied = supported && Notification.permission === "denied";

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      const msg = errorMessage(e);
      setMessage({ text: msg === "permission-denied" ? t("notify.denied") : msg, error: true });
    } finally {
      setBusy(false);
      void client.invalidateQueries({ queryKey: DEVICE_KEY });
    }
  }

  async function setPref(key: (typeof PREF_KEYS)[number], value: boolean) {
    if (!device.data) return;
    client.setQueryData<Prefs | null>(DEVICE_KEY, { ...device.data, [key]: value });
    const { error } = await db().from("push_subscriptions").update({ [key]: value }).eq("id", device.data.id);
    if (error) {
      setMessage({ text: errorMessage(error), error: true });
      void client.invalidateQueries({ queryKey: DEVICE_KEY });
    }
  }

  let body: React.ReactNode;
  if (!VAPID_PUBLIC_KEY) body = <p className="text-warning">{t("notify.notConfigured")}</p>;
  else if (needsInstall) body = <p className="text-warning">{t("notify.iosInstall")}</p>;
  else if (!supported) body = <p className="text-warning">{t("notify.unsupported")}</p>;
  else if (device.isPending) body = null;
  else if (!device.data)
    body = (
      <>
        {denied && <p className="text-warning">{t("notify.denied")}</p>}
        <Button className="justify-self-start" disabled={busy} onClick={() => run(async () => void (await enablePush(locale)))}>
          <Bell /> {t("notify.enable")}
        </Button>
        <p className="text-xs text-muted-foreground">{t("notify.otherDevices")}</p>
      </>
    );
  else
    body = (
      <>
        <p className="font-medium text-success">{t("notify.on")}</p>
        <div className="grid gap-3">
          {PREF_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-3">
              <Checkbox
                id={key}
                className="size-5"
                checked={device.data![key]}
                onCheckedChange={(v) => setPref(key, v === true)}
              />
              <Label htmlFor={key} className="font-normal">
                {t(`notify.${key.replace("notify_", "")}`)}
              </Label>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await notifyHousehold({ event: "test" });
                if (r.error) throw new Error(r.error);
                setMessage({ text: r.sent ? t("notify.testSent") : t("notify.testNone"), error: !r.sent });
              })
            }
          >
            <Send /> {t("notify.test")}
          </Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={busy} onClick={() => run(disablePush)}>
            <BellOff /> {t("notify.disable")}
          </Button>
        </div>
      </>
    );

  return (
    <Card data-guide="settings-notify">
      <CardHeader className="flex items-center gap-2 font-semibold">
        <Bell className="size-4" /> {t("notify.title")}
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <p className="text-muted-foreground">{t("notify.intro")}</p>
        {body}
        {device.error && <p className="text-destructive">{errorMessage(device.error)}</p>}
        {message && <p className={message.error ? "text-destructive" : "text-success"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
