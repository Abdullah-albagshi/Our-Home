"use client";

import { FileBadge, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FilePicker, SavedAttachments } from "@/components/Attachments";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addMonths, todayISO } from "@/lib/dates";
import { DOCUMENT_KIND_LIST, DOCUMENT_KINDS, documentStatus, type DocumentKind } from "@/lib/documents";
import { DEFAULT_REMINDERS, remindWindow } from "@/lib/reminders";
import { useFormat } from "@/lib/format";
import { useDeleteDocument, useDocuments, useSaveDocument } from "@/lib/home-queries";
import type { HomeDocument } from "@/lib/home-types";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const VALID_YEARS = [1, 2, 3, 5, 10];

/** `draft` prefills a new document (from something shared into the app); `onSaved` runs after saving. */
export function DocumentDialog({
  doc,
  draft,
  onClose,
  onSaved,
}: {
  doc: HomeDocument | null;
  draft?: { title: string; notes: string; files: File[] };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveDocument();
  const del = useDeleteDocument();
  const [kind, setKind] = useState<DocumentKind>(doc?.kind ?? (draft ? "other" : "car_registration"));
  const [title, setTitle] = useState(doc?.title ?? draft?.title ?? "");
  const [holder, setHolder] = useState(doc?.holder ?? "");
  const [number, setNumber] = useState(doc?.number ?? "");
  const [issue, setIssue] = useState(doc?.issue_date ?? "");
  const [noExpiry, setNoExpiry] = useState(doc ? !doc.expiry_date : false);
  const [expiry, setExpiry] = useState(doc?.expiry_date ?? "");
  const [remind, setRemind] = useState<number[]>(doc?.remind_offsets ?? [...DEFAULT_REMINDERS.documents]);
  const [notes, setNotes] = useState(doc?.notes ?? draft?.notes ?? "");
  const [files, setFiles] = useState<File[]>(draft?.files ?? []);

  function pickKind(k: DocumentKind) {
    // Fill the name from the type while it is still the default for the old type.
    if (!title.trim() || title === t(`docs.kinds.${kind}`)) setTitle(t(`docs.kinds.${k}`));
    setKind(k);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({
        id: doc?.id,
        values: {
          kind,
          title: title.trim() || t(`docs.kinds.${kind}`),
          holder: holder.trim() || null,
          number: number.trim() || null,
          issue_date: issue || null,
          expiry_date: noExpiry ? null : expiry || null,
          remind_days: remindWindow(remind),
          remind_offsets: remind,
          notes: notes.trim() || null,
        },
        files,
      });
      toast.success(t("common.saved"));
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err as Error);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{doc ? t("docs.edit") : t("docs.new")}</DialogTitle>
          </DialogHeader>
          <Field label={t("docs.kind")}>
            <div className="flex flex-wrap gap-1.5">
              {DOCUMENT_KIND_LIST.map((k) => (
                <Button key={k} type="button" size="xs" variant={kind === k ? "default" : "secondary"} onClick={() => pickKind(k)}>
                  <span aria-hidden>{DOCUMENT_KINDS[k].icon}</span> {t(`docs.kinds.${k}`)}
                </Button>
              ))}
            </div>
          </Field>
          <Field label={t("docs.name")} htmlFor="d-title">
            <Input id="d-title" placeholder={t("ph.docTitle")} required value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("docs.holder")} htmlFor="d-holder">
              <Input id="d-holder" placeholder={t("docs.holderHint")} value={holder} onChange={(e) => setHolder(e.target.value)} />
            </Field>
            <Field label={t("docs.number")} htmlFor="d-number">
              <Input id="d-number" placeholder={t("ph.docNumber")} value={number} onChange={(e) => setNumber(e.target.value)} />
            </Field>
          </div>
          <Field label={t("docs.issueDate")} htmlFor="d-issue">
            <Input id="d-issue" type="date" value={issue} onChange={(e) => setIssue(e.target.value)} />
          </Field>
          <Field label={t("docs.expiryDate")} htmlFor="d-expiry">
            <div className="grid gap-2">
              {!noExpiry && (
                <Input id="d-expiry" type="date" required min={issue || undefined} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {!noExpiry &&
                  VALID_YEARS.map((y) => (
                    <Button
                      key={y}
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setExpiry(addMonths(issue || todayISO(), y * 12))}
                    >
                      +{t("docs.years", { count: y })}
                    </Button>
                  ))}
                <Button type="button" size="xs" variant={noExpiry ? "default" : "ghost"} onClick={() => setNoExpiry(!noExpiry)}>
                  {t("docs.noExpiry")}
                </Button>
              </div>
            </div>
          </Field>
          {!noExpiry && <RemindPicker value={remind} onChange={setRemind} />}
          <Field label={t("purchase.notes")} htmlFor="d-notes">
            <Textarea id="d-notes" placeholder={t("ph.notes")} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <Field label={t("docs.files")}>
            {doc && <SavedAttachments owner={{ kind: "document", id: doc.id }} editable />}
            <FilePicker label={t("docs.addFile")} files={files} onChange={setFiles} />
          </Field>
          <DialogFooter className="gap-2 sm:justify-between">
            {doc && (
              <Button
                loading={del.isPending}
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={async () => {
                  if (!confirm(t("common.confirmDelete"))) return;
                  await del.mutateAsync(doc.id);
                  onClose();
                }}
              >
                <Trash2 /> {t("common.delete")}
              </Button>
            )}
            <Button type="submit" loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StatusBadge({ doc }: { doc: HomeDocument }) {
  const { t } = useTranslation();
  const s = documentStatus(doc.expiry_date, doc.remind_days);
  if (s.kind === "none") return null;
  const label =
    s.kind === "expired"
      ? t("warranty.expiredAgo", { count: -s.days })
      : s.days === 0
        ? t("warranty.expiresToday")
        : t("warranty.daysLeft", { count: s.days });
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap",
        s.kind === "valid" && "border-success/40 text-success",
        s.kind === "soon" && "border-warning/40 text-warning",
        s.kind === "expired" && "border-destructive/40 text-destructive",
      )}
    >
      {label}
    </Badge>
  );
}

export default function DocumentsPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const docs = useDocuments();
  const [editing, setEditing] = useState<HomeDocument | null | "new">(null);

  const groups = (["expired", "soon", "valid", "none"] as const)
    .map((kind) => ({
      kind,
      items: (docs.data ?? []).filter((d) => documentStatus(d.expiry_date, d.remind_days).kind === kind),
    }))
    .filter((g) => g.items.length);
  const heading = { expired: "docs.expired", soon: "docs.renewSoon", valid: "docs.valid", none: "docs.noDate" } as const;

  return (
    <>
      <PageHeader
        back="/more"
        title={t("docs.title")}
        subtitle={t("docs.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("docs.new")}>
            <Plus />
          </Button>
        }
      />
      {docs.isPending ? (
        <LoadingState />
      ) : docs.isError ? (
        <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
      ) : !docs.data.length ? (
        <EmptyState
          icon={FileBadge}
          title={t("docs.emptyTitle")}
          subtitle={t("docs.emptySubtitle")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("docs.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6">
          {groups.map((g) => (
            <section key={g.kind} className="grid gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">{t(heading[g.kind])}</h2>
              <ul className="grid gap-2">
                {g.items.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
                      onClick={() => setEditing(d)}
                    >
                      <span className="rounded-md bg-secondary p-2 text-lg leading-none" aria-hidden>
                        {DOCUMENT_KINDS[d.kind]?.icon ?? "📁"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span dir="auto" className="block truncate font-medium">
                          {d.title}
                          {d.holder && <span className="text-muted-foreground"> · {d.holder}</span>}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {d.expiry_date ? t("docs.expiresOn", { date: fmt.date(d.expiry_date) }) : t(`docs.kinds.${d.kind}`)}
                        </span>
                      </span>
                      <StatusBadge doc={d} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {editing && <DocumentDialog key={editing === "new" ? "new" : editing.id} doc={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
