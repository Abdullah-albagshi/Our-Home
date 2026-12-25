"use client";

import { Copy, Home, MoreHorizontal, Pencil, RefreshCw, Share2, ShieldCheck, UserMinus, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/Avatar";
import { MonthStartButton } from "@/components/MonthStart";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useRegenerateJoinCode, useRemoveMember, useRenameHousehold, useSetMemberRole } from "@/lib/home-queries";
import { inviteUrl, shareInvite } from "@/lib/invite";
import { useHousehold, useIsAdmin, useMembers } from "@/lib/queries";
import { useUserId } from "@/lib/auth";
import { toast } from "@/lib/toast";
import type { Member } from "@/lib/types";
import { errorMessage } from "@/lib/utils";

/** The database's admin errors, in the app's language. */
const ADMIN_ERRORS: Record<string, string> = {
  "last admin": "home.errLastAdmin",
  "only an admin can do this": "home.errNotAdmin",
  "cannot remove yourself": "home.errRemoveSelf",
};

/** Admin actions for one member: make admin or member, remove from the home. */
function MemberMenu({ member, isMe }: { member: Member; isMe: boolean }) {
  const { t } = useTranslation();
  const setRole = useSetMemberRole();
  const remove = useRemoveMember();
  const busy = setRole.isPending || remove.isPending;
  const makeAdmin = member.role !== "admin";
  const onError = (e: unknown) => {
    const key = ADMIN_ERRORS[errorMessage(e)];
    toast.error(key ? new Error(t(key)) : e);
  };

  function changeRole() {
    if (!makeAdmin && isMe && !confirm(t("home.stepDownConfirm"))) return;
    setRole.mutate(
      { userId: member.user_id, role: makeAdmin ? "admin" : "member" },
      {
        onSuccess: () => toast.success(t(makeAdmin ? "home.madeAdmin" : "home.madeMember", { name: member.display_name })),
        onError,
      },
    );
  }

  function removeMember() {
    if (!confirm(t("home.removeConfirm", { name: member.display_name }))) return;
    remove.mutate(member.user_id, {
      onSuccess: () => toast.success(t("home.removed", { name: member.display_name })),
      onError,
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          loading={busy}
          aria-label={t("home.manageMember", { name: member.display_name })}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={changeRole}>
          <ShieldCheck /> {makeAdmin ? t("home.makeAdmin") : t(isMe ? "home.stepDown" : "home.makeMember")}
        </DropdownMenuItem>
        {!isMe && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={removeMember}>
              <UserMinus /> {t("home.remove")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Home name, members, and the invite link / join code. */
export function HomeSettings() {
  const { t } = useTranslation();
  const household = useHousehold();
  const members = useMembers();
  const me = useUserId();
  const isAdmin = useIsAdmin();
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
            <Button size="sm" type="submit" loading={rename.isPending}>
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
                {m.role === "admin" && (
                  <Badge variant="secondary">
                    <ShieldCheck /> {t("home.admin")}
                  </Badge>
                )}
                {m.user_id === me && <span className="text-xs text-muted-foreground">{t("home.you")}</span>}
                {isAdmin && <MemberMenu member={m} isMe={m.user_id === me} />}
              </li>
            ))}
          </ul>
          {!isAdmin && <p className="mt-2 text-xs text-muted-foreground">{t("home.adminOnlyHint")}</p>}
        </div>

        <div className="grid justify-items-start gap-2">
          <p className="text-sm text-muted-foreground">{t("monthStart.settings")}</p>
          <MonthStartButton />
        </div>

        <div data-guide="settings-invite" className="grid gap-3 rounded-lg bg-secondary/60 p-3">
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
          {isAdmin && (
            <Button
              variant="ghost"
              size="sm"
              loading={regenerate.isPending}
              onClick={() => {
                if (!confirm(t("home.newCodeConfirm"))) return;
                regenerate.mutate(undefined, { onSuccess: () => toast.success(t("home.newCodeDone")), onError: toast.error });
              }}
            >
              <RefreshCw className={regenerate.isPending ? "animate-spin" : undefined} /> {t("home.newCode")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
