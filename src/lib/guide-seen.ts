import { create } from "zustand";
import { useAuth } from "./auth";
import { db } from "./supabase";

/** What changed on this device, used until the account has caught up. */
const useLocal = create<{ userId?: string; seen?: string[] | null }>(() => ({}));

function current() {
  const user = useAuth.getState().session?.user;
  const local = useLocal.getState();
  return local.userId && local.userId === user?.id ? local.seen : user?.user_metadata?.guides_seen;
}

/** Kept on the account, so a guide seen in Safari doesn't come back in the Home Screen app. */
function save(seen: string[] | null) {
  const userId = useAuth.getState().session?.user.id;
  if (!userId) return;
  useLocal.setState({ userId, seen });
  // Without a connection the worst case is seeing a tip once more.
  void db().auth.updateUser({ data: { guides_seen: seen } }).catch(() => {});
}

export function useGuidesSeen(): unknown {
  const user = useAuth((s) => s.session?.user);
  const local = useLocal();
  return local.userId && local.userId === user?.id ? local.seen : user?.user_metadata?.guides_seen;
}

/** Shows each screen's guide again on its next visit: for new people, and from More > App guide. */
export const startGuides = () => save([]);
export const turnOffGuides = () => save(null);

export function markGuideSeen(path: string) {
  const seen = current();
  if (Array.isArray(seen) && !seen.includes(path)) save([...seen, path]);
}
