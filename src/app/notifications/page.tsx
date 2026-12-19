import NotificationsPage from "./notifications";

// Rendered in the browser once the Supabase session loads (same as the other tabs).
export const instant = false;

export default function Page() {
  return <NotificationsPage />;
}
