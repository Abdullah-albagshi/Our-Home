"use client";

import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { AppShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { HouseholdSetup } from "@/components/HouseholdSetup";
import { ErrorState, LoadingState } from "@/components/States";
import { useAuth } from "@/lib/auth";
import i18n from "@/lib/i18n";
import { queryClient, useMembership } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { cloudEnabled } from "@/lib/supabase";

function Gate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { session, ready, init } = useAuth();
  const client = useQueryClient();
  const membership = useMembership();

  useEffect(() => init(), [init]);
  // Drop cached data from a previous account on sign-out.
  useEffect(() => {
    if (ready && !session) client.clear();
  }, [ready, session, client]);

  if (!cloudEnabled) return <p className="p-6 text-center text-warning">{t("common.notConfigured")}</p>;
  if (!ready) return <LoadingState />;
  if (!session) return <AuthScreen />;
  if (membership.isPending) return <LoadingState />;
  if (membership.isError) return <ErrorState error={membership.error} onRetry={() => membership.refetch()} />;
  if (!membership.data) return <HouseholdSetup />;
  return <AppShell>{children}</AppShell>;
}

export function Providers({ children }: { children: ReactNode }) {
  const hydrate = useAppStore((s) => s.hydrate);
  useEffect(() => {
    hydrate();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    }
  }, [hydrate]);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <Gate>{children}</Gate>
      </I18nextProvider>
    </QueryClientProvider>
  );
}
