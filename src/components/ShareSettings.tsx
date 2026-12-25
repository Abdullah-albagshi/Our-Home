"use client";

import { KeyRound, Share2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Code } from "@/components/ApplePaySettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useCreateApiToken } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { errorMessage } from "@/lib/utils";

/**
 * The Scriptable share-sheet script, with this app's address and the key filled in.
 * iPhone web apps can't appear in the share sheet themselves, so Scriptable's "Run Script"
 * share extension takes the text, link or photos and sends them to /api/shortcut/share.
 * Run from the app (not the share sheet) it uses what's on the clipboard.
 */
export function shareScript(origin: string, key: string, lang: "ar" | "en") {
  return `// Home: share to the app (Scriptable)
// Script settings → Share Sheet Inputs: Text, URLs, Images, File URLs.
const KEY = "${key}";
const LANG = "${lang}";
const API = "${origin}/api/shortcut/share";
const ar = LANG === "ar";
const L = ar
  ? { title: "أرسل إلى بيتنا", grocery: "🛒 للمقاضي", todo: "✅ مهمة", doc: "📄 مستند", sticker: "⭐ ملصق", cancel: "إلغاء", name: "العنوان", ok: "تم", empty: "ما فيه شي أرسله. انسخ رسالة أو شاركها من أي تطبيق.", photos: "صور" }
  : { title: "Send to Home", grocery: "🛒 Groceries", todo: "✅ To-do", doc: "📄 Document", sticker: "⭐ Sticker", cancel: "Cancel", name: "Title", ok: "Done", empty: "Nothing to send. Copy a message or share it from any app.", photos: "photos" };

let text = (args.plainTexts || []).join("\\n").trim();
const urls = (args.urls || []).map(String);
const images = args.images || [];
const fileURLs = (args.fileURLs || []).map(String).filter((p) => /\\.(pdf|jpe?g|png|heic|webp)$/i.test(p));
if (!text && !urls.length && !images.length && !fileURLs.length) text = (Pasteboard.pasteString() || "").trim();
const url = urls.find((u) => !text.includes(u)) || "";

async function say(message) {
  const a = new Alert();
  a.title = L.title;
  a.message = message;
  a.addAction(L.ok);
  await a.present();
}

function shrink(img) {
  const max = 1600;
  const scale = Math.min(1, max / Math.max(img.size.width, img.size.height));
  if (scale === 1) return img;
  const ctx = new DrawContext();
  ctx.size = new Size(Math.round(img.size.width * scale), Math.round(img.size.height * scale));
  ctx.respectScreenScale = false;
  ctx.drawImageInRect(img, new Rect(0, 0, ctx.size.width, ctx.size.height));
  return ctx.getImage();
}

// Stickers: pictures at most 512px, as PNG so a see-through background is kept; .webp files
// (WhatsApp's sticker format, which can move) are sent as they are.
function stickerFiles() {
  const files = [];
  for (const img of images.slice(0, 30)) {
    const max = 512;
    const scale = Math.min(1, max / Math.max(img.size.width, img.size.height));
    let out = img;
    if (scale < 1) {
      const ctx = new DrawContext();
      ctx.size = new Size(Math.round(img.size.width * scale), Math.round(img.size.height * scale));
      ctx.respectScreenScale = false;
      ctx.opaque = false;
      ctx.drawImageInRect(img, new Rect(0, 0, ctx.size.width, ctx.size.height));
      out = ctx.getImage();
    }
    files.push({ data: Data.fromPNG(out).toBase64String(), type: "image/png" });
  }
  for (const p of fileURLs.slice(0, 30 - files.length)) {
    const path = decodeURIComponent(p.replace(/^file:\\/\\//, ""));
    const ext = path.split(".").pop().toLowerCase();
    if (ext === "webp" || ext === "png") files.push({ data: Data.fromFile(path).toBase64String(), type: "image/" + ext });
    else { const img = Image.fromFile(path); if (img) files.push({ data: Data.fromPNG(img).toBase64String(), type: "image/png" }); }
  }
  return files;
}

async function send(kind, title) {
  let files = [];
  if (kind === "sticker") files = stickerFiles();
  if (kind === "document") {
    for (const img of images.slice(0, 6)) files.push({ data: Data.fromJPEG(shrink(img)).toBase64String(), type: "image/jpeg" });
    for (const p of fileURLs.slice(0, 6 - files.length)) {
      const path = decodeURIComponent(p.replace(/^file:\\/\\//, ""));
      const ext = path.split(".").pop().toLowerCase();
      const type = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : ext === "heic" ? "image/heic" : ext === "webp" ? "image/webp" : "image/jpeg";
      files.push({ data: Data.fromFile(path).toBase64String(), name: path.split("/").pop(), type });
    }
  }
  const req = new Request(API);
  req.method = "POST";
  req.timeoutInterval = 30;
  req.headers = { Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
  req.body = JSON.stringify({ kind, title, text, url, files, lang: LANG });
  let res;
  try { res = await req.loadJSON(); } catch (e) { res = { ok: false, message: String(e) }; }
  await say(res.message || res.error || "?");
}

if (!text && !url && !images.length && !fileURLs.length) {
  await say(L.empty);
} else {
  const hasFiles = images.length + fileURLs.length > 0;
  const menu = new Alert();
  menu.title = L.title;
  menu.message = (text || url).slice(0, 300) + (hasFiles ? "\\n📷 " + (images.length + fileURLs.length) + " " + L.photos : "");
  const kinds = [];
  if (text) { menu.addAction(L.grocery); kinds.push("grocery"); }
  menu.addAction(L.todo); kinds.push("todo");
  menu.addAction(L.doc); kinds.push("document");
  if (hasFiles) { menu.addAction(L.sticker); kinds.push("sticker"); }
  menu.addCancelAction(L.cancel);
  const pick = await menu.presentSheet();
  if (pick === -1) {
    // Cancelled.
  } else if (kinds[pick] === "grocery" || kinds[pick] === "sticker") {
    await send(kinds[pick], "");
  } else {
    // Let the title be fixed before saving: the first line, or empty for photos only.
    const first = (text.split("\\n").find((l) => l.trim()) || "").slice(0, 120);
    const ask = new Alert();
    ask.title = kinds[pick] === "todo" ? L.todo : L.doc;
    ask.addTextField(L.name, /^https?:/.test(first) ? "" : first);
    ask.addAction(L.ok);
    ask.addCancelAction(L.cancel);
    if ((await ask.present()) !== -1) {
      const title = ask.textFieldValue(0).trim();
      if (title && text.startsWith(first)) text = text.slice(first.length).trim();
      await send(kinds[pick], title);
    }
  }
}
Script.complete();
`;
}

/** Settings card: send WhatsApp messages, links and photos into the app from any app. */
export function ShareSettings() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const create = useCreateApiToken();
  const [newKey, setNewKey] = useState<string | null>(null);
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || (typeof window !== "undefined" ? window.location.origin : "");
  const key = newKey ?? "hk_…";

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 font-semibold">
        <Share2 className="size-4" /> {t("shareSetup.title")}
      </CardHeader>
      <CardContent className="grid min-w-0 gap-4 text-sm break-words">
        <p className="text-muted-foreground">{t("shareSetup.intro")}</p>
        <p className="text-muted-foreground">
          {t("shareSetup.pasteInstead")}{" "}
          <Link href="/share" className="font-medium text-primary underline-offset-2 hover:underline">
            {t("share.title")}
          </Link>
        </p>

        {newKey ? (
          <div className="grid gap-2 rounded-lg border border-primary p-3">
            <p className="font-medium">{t("applePay.newKeyTitle")}</p>
            <p className="text-muted-foreground">{t("shareSetup.keyFilledIn")}</p>
            <Code>{newKey}</Code>
          </div>
        ) : (
          <div className="grid gap-1">
            <Button
              type="button"
              className="h-auto justify-self-stretch whitespace-normal py-2 sm:justify-self-start"
              loading={create.isPending}
              onClick={async () => setNewKey(await create.mutateAsync("Share"))}
            >
              <KeyRound /> {t("shareSetup.createKey")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("siri.sameKey")}</p>
          </div>
        )}
        {create.error && <p className="text-destructive">{errorMessage(create.error)}</p>}

        <details className="min-w-0 rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">{t("shareSetup.howTo")}</summary>
          <ol className="mt-3 grid min-w-0 list-decimal gap-2 ps-5 text-muted-foreground">
            <li>{t("shareSetup.step1")}</li>
            <li className="grid min-w-0 gap-1.5">
              {t("shareSetup.step2")}
              {/* The script is long: scroll inside the box so the steps after it stay close. */}
              <div className="max-h-72 min-w-0 overflow-y-auto rounded-md">
                <Code>{shareScript(origin, key, locale === "en" ? "en" : "ar")}</Code>
              </div>
            </li>
            <li>{t("shareSetup.step3")}</li>
            <li>{t("shareSetup.step4")}</li>
            <li>{t("shareSetup.step5")}</li>
          </ol>
        </details>
        <p className="text-xs text-muted-foreground">{t("shareSetup.android")}</p>
      </CardContent>
    </Card>
  );
}
