"use client";

import { KeyRound, LayoutGrid, Mic } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Code } from "@/components/ApplePaySettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useCreateApiToken } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { errorMessage } from "@/lib/utils";

/** The Scriptable widget script, with this app's address and the key filled in. */
export function widgetScript(origin: string, key: string, lang: "ar" | "en") {
  return `// Home: grocery list widget (Scriptable)
const KEY = "${key}";
const LANG = "${lang}";
const API = "${origin}/api/shortcut/grocery?lang=" + LANG;
const OPEN = "${origin}/shopping";

const req = new Request(API);
req.headers = { Authorization: "Bearer " + KEY };
let data;
try { data = await req.loadJSON(); } catch (e) { data = { ok: false, error: String(e) }; }

const fam = config.widgetFamily || "large";
const rtl = LANG === "ar";
const w = new ListWidget();
w.url = OPEN;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
const line = (text, size, bold) => {
  const t = w.addText(text);
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.lineLimit = 1;
  if (rtl) t.rightAlignText();
  return t;
};

if (fam.startsWith("accessory")) {
  line("🛒 " + (data.ok ? data.count : "!"), 13, true);
  if (data.ok) data.items.slice(0, 2).forEach((i) => line(i.name, 12));
} else {
  const max = { small: 5, medium: 5, large: 13, extraLarge: 13 }[fam] || 8;
  line((rtl ? "🛒 المقاضي" : "🛒 Groceries") + (data.ok ? " · " + data.count : ""), 15, true);
  w.addSpacer(6);
  if (!data.ok) line(data.error || "Error", 12);
  else if (!data.count) line(data.text, 14);
  else {
    data.items.slice(0, max).forEach((i) =>
      line(i.emoji + " " + i.name + (i.quantity ? " ×" + i.quantity : ""), fam === "small" ? 12 : 14));
    if (data.count > max) line("+" + (data.count - max), 12).textOpacity = 0.6;
  }
  w.addSpacer();
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentLarge();
Script.complete();
`;
}

/** Settings card: "Hey Siri, add milk" and a Home Screen widget of the list. */
export function SiriWidgetSettings() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const create = useCreateApiToken();
  const [newKey, setNewKey] = useState<string | null>(null);
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const endpoint = `${origin}/api/shortcut/grocery`;
  const key = newKey ?? "hk_…";

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 font-semibold">
        <Mic className="size-4" /> {t("siri.title")}
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4 text-sm break-words">
        <p className="text-muted-foreground">{t("siri.intro")}</p>

        {newKey ? (
          <div className="grid gap-2 rounded-lg border border-primary p-3">
            <p className="font-medium">{t("applePay.newKeyTitle")}</p>
            <p className="text-muted-foreground">{t("siri.keyFilledIn")}</p>
            <Code>{newKey}</Code>
          </div>
        ) : (
          <div className="grid gap-1">
            <Button
              type="button"
              className="h-auto justify-self-stretch whitespace-normal py-2 sm:justify-self-start"
              disabled={create.isPending}
              onClick={async () => setNewKey(await create.mutateAsync("Siri"))}
            >
              <KeyRound /> {t("siri.createKey")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("siri.sameKey")}</p>
          </div>
        )}
        {create.error && <p className="text-destructive">{errorMessage(create.error)}</p>}

        {/* Siri: add items */}
        <details className="min-w-0 rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">{t("siri.addHowTo")}</summary>
          <ol className="mt-3 grid min-w-0 list-decimal gap-2 ps-5 text-muted-foreground">
            <li>{t("siri.add1")}</li>
            <li>{t("siri.add2")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("siri.add3")}
              <Code>{endpoint}</Code>
            </li>
            <li className="grid min-w-0 gap-1.5">
              {t("siri.add4")}
              <Code>{"Bearer " + key}</Code>
            </li>
            <li>
              {t("siri.add5")}
              <ul className="mt-1 grid list-disc gap-0.5 ps-5 text-xs" dir="ltr">
                <li className="text-start">text → Dictated Text</li>
              </ul>
            </li>
            <li>{t("siri.add6")}</li>
            <li>{t("siri.add7")}</li>
          </ol>
        </details>

        {/* Siri: read the list */}
        <details className="min-w-0 rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">{t("siri.listHowTo")}</summary>
          <ol className="mt-3 grid min-w-0 list-decimal gap-2 ps-5 text-muted-foreground">
            <li>{t("siri.list1")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("siri.list2")}
              <Code>{`${endpoint}?lang=${locale}`}</Code>
            </li>
            <li>{t("siri.list3")}</li>
            <li>{t("siri.list4")}</li>
          </ol>
        </details>

        {/* Home Screen widget */}
        <details className="min-w-0 rounded-lg border p-3">
          <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
            <LayoutGrid className="size-4" /> {t("siri.widgetHowTo")}
          </summary>
          <p className="mt-2 text-muted-foreground">{t("siri.widgetWhy")}</p>
          <ol className="mt-3 grid min-w-0 list-decimal gap-2 ps-5 text-muted-foreground">
            <li>{t("siri.widget1")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("siri.widget2")}
              <Code>{widgetScript(origin, key, locale === "en" ? "en" : "ar")}</Code>
            </li>
            <li>{t("siri.widget3")}</li>
            <li>{t("siri.widget4")}</li>
          </ol>
        </details>
      </CardContent>
    </Card>
  );
}
