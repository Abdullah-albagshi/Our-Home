"use client";

import { ClipboardPaste, FileBadge, ListTodo, ShoppingCart, type LucideIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FilePicker } from "@/components/Attachments";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { DocumentDialog } from "@/app/documents/documents";
import { TodoDialog } from "@/app/todos/todos";
import { useAddGrocery } from "@/lib/queries";
import { guessShareKind, parseSharedGroceries, sharedDraft, type ShareKind } from "@/lib/share";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** Files the service worker kept from an Android/desktop share (see public/sw.js). */
const SHARE_CACHE = "share-inbox";

async function takeSharedFiles(count: number): Promise<File[]> {
  if (!count || typeof caches === "undefined") return [];
  const cache = await caches.open(SHARE_CACHE);
  const files: File[] = [];
  for (let i = 0; i < count; i++) {
    const res = await cache.match(`/share-inbox/${i}`);
    if (!res) continue;
    const type = res.headers.get("content-type") || "application/octet-stream";
    const name = decodeURIComponent(res.headers.get("x-file-name") || `shared-${i + 1}`);
    files.push(new File([await res.blob()], name, { type }));
  }
  await caches.delete(SHARE_CACHE);
  return files;
}

const KINDS: { id: ShareKind; icon: LucideIcon; label: string }[] = [
  { id: "grocery", icon: ShoppingCart, label: "share.asGrocery" },
  { id: "todo", icon: ListTodo, label: "share.asTodo" },
  { id: "document", icon: FileBadge, label: "share.asDocument" },
];

function Share() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const sharedTitle = params.get("title") ?? "";
  const url = params.get("url") ?? "";
  const [text, setText] = useState(() => [params.get("text") ?? "", url && !(params.get("text") ?? "").includes(url) ? url : ""].filter(Boolean).join("\n"));
  const [files, setFiles] = useState<File[]>([]);
  const [picked, setPicked] = useState<ShareKind | null>(null);
  const [open, setOpen] = useState(false);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const add = useAddGrocery();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    void takeSharedFiles(Number(params.get("files") ?? 0)).then((f) => f.length && setFiles(f));
  }, [params]);

  const kind = picked ?? guessShareKind({ title: sharedTitle, text, hasFile: files.length > 0 });
  const items = useMemo(() => parseSharedGroceries([sharedTitle, text].filter(Boolean).join("\n")), [sharedTitle, text]);
  const draft = useMemo(() => sharedDraft({ title: sharedTitle, text }), [sharedTitle, text]);
  const chosen = items.filter((_, i) => !skip.has(i));
  const empty = !text.trim() && !sharedTitle && !files.length;

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText((cur) => (cur.trim() ? cur + "\n" + clip : clip));
    } catch {
      toast.error(t("share.pasteFailed"));
    }
  }

  async function addGroceries() {
    setAdding(true);
    try {
      for (const i of chosen) await add.mutateAsync({ name: i.name, quantity: i.quantity });
      toast.success(t("share.addedItems", { count: chosen.length }));
      router.push("/groceries");
    } catch (e) {
      toast.error(e as Error);
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <PageHeader back="/more" title={t("share.title")} subtitle={t("share.subtitle")} />
      <div className="grid gap-4">
        <Card>
          <CardContent className="grid gap-3">
            <Textarea
              rows={5}
              placeholder={t("share.placeholder")}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSkip(new Set());
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={paste}>
                <ClipboardPaste /> {t("share.paste")}
              </Button>
            </div>
            {sharedTitle && (
              <p className="text-sm text-muted-foreground" dir="auto">
                {sharedTitle}
              </p>
            )}
          </CardContent>
        </Card>

        <div role="radiogroup" aria-label={t("share.addAs")} className="grid grid-cols-3 gap-2">
          {KINDS.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={kind === id}
              onClick={() => setPicked(id)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-sm transition-colors",
                kind === id ? "border-primary bg-primary/10 ring-2 ring-primary/40" : "hover:bg-secondary",
              )}
            >
              <Icon className="size-5" />
              {t(label)}
            </button>
          ))}
        </div>

        {kind === "grocery" && (
          <Card>
            <CardContent className="grid gap-3">
              {items.length ? (
                <ul className="grid gap-2">
                  {items.map((item, i) => (
                    <li key={item.name + i}>
                      <label className="flex items-center gap-3">
                        <Checkbox
                          checked={!skip.has(i)}
                          onCheckedChange={(on) =>
                            setSkip((s) => {
                              const next = new Set(s);
                              if (on) next.delete(i);
                              else next.add(i);
                              return next;
                            })
                          }
                        />
                        <span dir="auto" className="flex-1">
                          {item.name}
                        </span>
                        {item.quantity != null && <span className="text-muted-foreground">×{item.quantity}</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("share.noItems")}</p>
              )}
              <Button type="button" disabled={!chosen.length} loading={adding} onClick={addGroceries}>
                <ShoppingCart /> {t("share.addItems", { count: chosen.length })}
              </Button>
            </CardContent>
          </Card>
        )}

        {kind === "todo" && (
          <Card>
            <CardContent className="grid gap-3">
              <p className="font-medium" dir="auto">
                {draft.title || t("share.noText")}
              </p>
              {draft.notes && (
                <p className="line-clamp-4 text-sm whitespace-pre-line text-muted-foreground" dir="auto">
                  {draft.notes}
                </p>
              )}
              <Button type="button" disabled={!draft.title} onClick={() => setOpen(true)}>
                <ListTodo /> {t("share.makeTodo")}
              </Button>
            </CardContent>
          </Card>
        )}

        {kind === "document" && (
          <Card>
            <CardContent className="grid gap-3">
              <FilePicker label={t("share.addPhoto")} files={files} onChange={setFiles} />
              <Button type="button" disabled={empty} onClick={() => setOpen(true)}>
                <FileBadge /> {t("share.makeDocument")}
              </Button>
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-muted-foreground">{t("share.iphoneHint")}</p>
      </div>

      {open && kind === "todo" && <TodoDialog todo={null} draft={draft} onClose={() => setOpen(false)} onSaved={() => router.push("/todos")} />}
      {open && kind === "document" && (
        <DocumentDialog
          doc={null}
          draft={{ ...draft, files }}
          onClose={() => setOpen(false)}
          onSaved={() => router.push("/documents")}
        />
      )}
    </>
  );
}

export default function SharePage() {
  return (
    <Suspense>
      <Share />
    </Suspense>
  );
}
