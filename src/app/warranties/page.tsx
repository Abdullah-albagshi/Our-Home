import WarrantiesPage from "./warranties";

// The page renders in the browser once the Supabase session loads, so there is
// nothing for Next.js to prerender and validate for instant navigation.
export const instant = false;

export default function Page() {
  return <WarrantiesPage />;
}
