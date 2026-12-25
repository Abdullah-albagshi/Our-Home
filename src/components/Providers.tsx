"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Toaster } from "sonner";
import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { I18nextProvider, useTranslation } from "react-i18next";
import { AppShell } from "@/components/AppShell";
import { AuthScreen, NewPasswordScreen } from "@/components/AuthScreen";
import { HouseholdSetup } from "@/components/HouseholdSetup";
import { UpdateNotice } from "@/components/UpdateNotice";
import { ErrorState, LaunchScreen } from "@/components/States";
import { useAuth } from "@/lib/auth";
import { capturePendingJoinCode } from "@/lib/invite";
import i18n from "@/lib/i18n";
import { listenForInstallPrompt } from "@/lib/install-prompt";
import { queryClient, useMembership } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { cloudEnabled } from "@/lib/supabase";

// Pages anyone can open without signing in (Google links to the privacy policy).
const PUBLIC_PATHS = new Set(["/privacy"]);

function Gate({ children }: { children: ReactNode }) {
  if (PUBLIC_PATHS.has(usePathname())) return <>{children}</>;
  return <SignedInGate>{children}</SignedInGate>;
}

function SignedInGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { session, ready, init, recovering } = useAuth();
  const client = useQueryClient();
  const membership = useMembership();

  useEffect(() => {
    capturePendingJoinCode();
    return init();
  }, [init]);
  // Drop cached data from a previous account on sign-out.
  useEffect(() => {
    if (ready && !session) client.clear();
  }, [ready, session, client]);

  if (!cloudEnabled) return <p className="p-6 text-center text-warning">{t("common.notConfigured")}</p>;
  // Until the saved sign-in and lists are read (one frame when they exist), show the launch screen
  // rather than list placeholders: it is also what the page's HTML shows before the JavaScript loads.
  if (!ready) return <LaunchScreen />;
  if (!session) return <AuthScreen />;
  if (recovering) return <NewPasswordScreen />;
  if (membership.isPending) return <LaunchScreen />;
  if (membership.isError) return <ErrorState error={membership.error} onRetry={() => membership.refetch()} />;
  if (!membership.data) return <HouseholdSetup />;
  return <AppShell>{children}</AppShell>;
}

// Lists are saved on the phone so the app opens instantly and still shows data without signal.
const PERSISTED = new Set(["membership", "members", "groceries", "purchases", "warranties", "bills", "maintenance_tasks", "budgets", "recurring_groceries", "todos"]);
const persister = createSyncStoragePersister({
  storage: typeof window === "undefined" ? undefined : window.localStorage,
  key: "home-cache",
});

function AppToaster() {
  const locale = useAppStore((s) => s.locale);
  const dark = useAppStore((s) => s.dark);
  return (
    <Toaster
      position="top-center"
      dir={locale === "ar" ? "rtl" : "ltr"}
      theme={dark ? "dark" : "light"}
      richColors
      closeButton
      offset="max(env(safe-area-inset-top), 12px)"
      toastOptions={{ className: "font-[inherit]" }}
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const hydrate = useAppStore((s) => s.hydrate);
  useEffect(() => {
    hydrate();
    listenForInstallPrompt();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    }
  }, [hydrate]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 7 * 24 * 60 * 60_000,
        buster: "v1",
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => q.state.status === "success" && PERSISTED.has(String(q.queryKey[0])),
        },
      }}
    >
      <I18nextProvider i18n={i18n}>
        <Gate>{children}</Gate>
        <AppToaster />
        <UpdateNotice />
      </I18nextProvider>
    </PersistQueryClientProvider>
  );
}
