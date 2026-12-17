"use client";

import { Copy, Home, Pencil, RefreshCw, Share2, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRegenerateJoinCode, useRenameHousehold } from "@/lib/home-queries";
import { inviteUrl, shareInvite } from "@/lib/invite";
import { useHousehold, useMembers } from "@/lib/queries";
import { useUserId } from "@/lib/auth";
import { toast } from "@/lib/toast";

/** Home name, members, and the invite link / join code. */
export function HomeSettings() {
  const { t } = useTranslation();
  const household = useHousehold();
  const members = useMembers();
  const me = useUserId();
  const rename = useRenameHousehold();
  const regenerate = useRegenerateJoinCode();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(household.name);

  async function invite() {
    const result = await shareInvite(household.join_code, household.name, t("home.inviteText", { home: household.name }));
    if (result === "copied") toast.success(t("home.linkCopied"));
  }

  return (
    <Card>
      <CardHeader className="flex items-center gap-2 font-semibold">
        <Home className="size-4" />
        {editing ? (
          <form
            className="flex flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              rename.mutate(name.trim(), { onSuccess: () => setEditing(false), onError: toast.error });
            }}
          >
            <Input value={name} placeholder={t("ph.homeName")} onChange={(e) => setName(e.target.value)} autoFocus className="h-8" />
            <Button size="sm" type="submit" disabled={rename.isPending}>
              {t("common.save")}
            </Button>
          </form>
        ) : (
          <>
            <span dir="auto" className="flex-1">
              {household.name}
            </span>
            <Button variant="ghost" size="icon-sm" onClick={() => setEditing(true)} aria-label={t("home.rename")}>
              <Pencil />
            </Button>
          </>
        )}
      </CardHeader>
      <CardContent className="grid gap-5">
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Users className="size-4" /> {t("settings.members")}
          </p>
          <ul className="grid gap-2">
            {members.data?.map((m) => (
              <li key={m.user_id} className="flex items-center gap-3">
                <Avatar name={m.display_name} path={m.avatar_path} />
                <span dir="auto" className="flex-1">
                  {m.display_name}
                </span>
                {m.user_id === me && <span className="text-xs text-muted-foreground">{t("home.you")}</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-3 rounded-lg bg-secondary/60 p-3">
          <p className="text-sm text-muted-foreground">{t("settings.shareCode")}</p>
          <div className="flex items-center gap-2">
            <code dir="ltr" className="flex-1 rounded-md bg-background px-3 py-2 text-center text-lg font-semibold tracking-[0.3em]">
              {household.join_code}
            </code>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("home.copyCode")}
              onClick={() => {
                void navigator.clipboard?.writeText(household.join_code);
                toast.success(t("home.codeCopied"));
              }}
            >
              <Copy />
            </Button>
          </div>
          <Button onClick={invite}>
            <Share2 /> {t("home.shareLink")}
          </Button>
          <p className="truncate text-center text-xs text-muted-foreground" dir="ltr">
            {typeof window !== "undefined" ? inviteUrl(household.join_code) : ""}
          </p>
          <Button
            variant="ghost"
            size="sm"
            disabled={regenerate.isPending}
            onClick={() => {
              if (!confirm(t("home.newCodeConfirm"))) return;
              regenerate.mutate(undefined, { onSuccess: () => toast.success(t("home.newCodeDone")), onError: toast.error });
            }}
          >
            <RefreshCw className={regenerate.isPending ? "animate-spin" : undefined} /> {t("home.newCode")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
