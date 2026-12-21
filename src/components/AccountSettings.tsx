"use client";

import { Camera, KeyRound, Loader2, LogOut, Mail, Trash2, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/Avatar";
import { Field } from "@/components/Field";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { authErrorKey, signOut, updateEmail, updatePassword, useAuth } from "@/lib/auth";
import { squareAvatar, useUpdateProfile } from "@/lib/home-queries";
import { useMembership } from "@/lib/queries";
import { toast } from "@/lib/toast";

type Sheet = "password" | "email" | null;

/** Profile (name, photo) and sign-in details. */
export function AccountSettings() {
  const { t } = useTranslation();
  const email = useAuth((s) => s.session?.user.email ?? "");
  const member = useMembership().data?.member;
  const update = useUpdateProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(member?.display_name ?? "");
  const [sheet, setSheet] = useState<Sheet>(null);
  const nameChanged = !!name.trim() && name.trim() !== member?.display_name;

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      await update.mutateAsync({ avatar: await squareAvatar(file) });
      toast.success(t("account.photoSaved"));
    } catch (err) {
      toast.error(err);
    }
  }

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 font-semibold">
        <UserRound className="size-4" /> {t("account.title")}
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative rounded-full"
            aria-label={t("account.changePhoto")}
          >
            <Avatar name={member?.display_name ?? email} path={member?.avatar_path} className="size-16 text-lg" />
            <span className="absolute -end-1 -bottom-1 rounded-full bg-primary p-1.5 text-primary-foreground shadow">
              {update.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              void pickPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" dir="auto">
              {member?.display_name}
            </p>
            <p className="truncate text-sm text-muted-foreground" dir="auto">
              {email}
            </p>
            {member?.avatar_path && (
              <Button
                variant="link"
                size="sm"
                className="h-auto px-0 text-muted-foreground"
                onClick={() => update.mutate({ avatar: null })}
              >
                <Trash2 /> {t("account.removePhoto")}
              </Button>
            )}
          </div>
        </div>

        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate(
              { displayName: name.trim() },
              { onSuccess: () => toast.success(t("account.nameSaved")), onError: toast.error },
            );
          }}
        >
          <div className="flex-1">
            <Field label={t("setup.yourName")} htmlFor="profile-name">
              <Input id="profile-name" placeholder={t("ph.yourName")} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" disabled={!nameChanged} loading={update.isPending}>
            {t("common.save")}
          </Button>
        </form>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => setSheet("password")}>
            <KeyRound /> {t("account.changePassword")}
          </Button>
          <Button variant="outline" onClick={() => setSheet("email")}>
            <Mail /> {t("account.changeEmail")}
          </Button>
          <Button variant="outline" onClick={() => signOut()}>
            <LogOut className="rtl:rotate-180" /> {t("auth.signOut")}
          </Button>
          <Button variant="ghost" className="text-destructive" onClick={() => signOut("global")}>
            <LogOut className="rtl:rotate-180" /> {t("account.signOutAll")}
          </Button>
        </div>
      </CardContent>
      {sheet && <CredentialDialog kind={sheet} onClose={() => setSheet(null)} />}
    </Card>
  );
}

function CredentialDialog({ kind, onClose }: { kind: "password" | "email"; onClose: () => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (kind === "password" && value !== confirm) return setError(t("auth.errors.mismatch"));
    setBusy(true);
    setError(null);
    try {
      if (kind === "password") {
        await updatePassword(value);
        toast.success(t("account.passwordSaved"));
      } else {
        await updateEmail(value.trim());
        toast.success(t("account.emailSent", { email: value.trim() }));
      }
      onClose();
    } catch (err) {
      const key = authErrorKey(err);
      setError(key ? t(key) : String((err as Error).message ?? err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{kind === "password" ? t("account.changePassword") : t("account.changeEmail")}</DialogTitle>
          </DialogHeader>
          {kind === "password" ? (
            <>
              <Field label={t("auth.newPassword")} htmlFor="acc-new-password">
                <PasswordInput
                  id="acc-new-password" placeholder={t("ph.newPassword")}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  showStrength
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </Field>
              <Field label={t("auth.confirmPassword")} htmlFor="acc-confirm-password">
                <PasswordInput
                  id="acc-confirm-password" placeholder={t("ph.confirmPassword")}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </Field>
            </>
          ) : (
            <Field label={t("account.newEmail")} htmlFor="acc-email">
              <Input
                id="acc-email" placeholder={t("ph.email")}
                type="email"
                autoComplete="email"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">{t("account.emailHint")}</p>
            </Field>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
