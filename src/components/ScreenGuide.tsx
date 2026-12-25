"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { guideFor, type GuidePath } from "@/lib/guide";
import { markGuideSeen, useGuidesSeen } from "@/lib/guide-seen";

// Loaded only when there is a guide to show, so it adds nothing to the app's launch.
const AppGuide = dynamic(() => import("./AppGuide"), { ssr: false });

/** Shows a screen's short guide the first time someone new opens it. */
export function ScreenGuide() {
  const pathname = usePathname();
  const next = guideFor(pathname, useGuidesSeen());
  const [active, setActive] = useState<GuidePath | null>(null);

  useEffect(() => {
    if (!next) return;
    const timer = setInterval(() => {
      // Wait while something else has the screen, such as a dialog or an incoming call.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      markGuideSeen(next);
      setActive(next);
    }, 500);
    return () => clearInterval(timer);
  }, [next]);

  // Leaving the screen ends its guide.
  useEffect(() => () => setActive(null), [pathname]);

  return active === pathname ? <AppGuide key={active} path={active} onClose={() => setActive(null)} /> : null;
}
