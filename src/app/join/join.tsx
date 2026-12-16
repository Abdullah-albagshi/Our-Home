"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingState } from "@/components/States";

// Reached only when already in a home (otherwise the sign-in or setup screen shows), so just go home.
export default function JoinPage() {
  const router = useRouter();
  useEffect(() => router.replace("/"), [router]);
  return <LoadingState />;
}
