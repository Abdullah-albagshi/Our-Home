import { ComparePage } from "./compare";

// Client-rendered like the other pages: prices load after the page opens.
export const instant = false;

export default function Page() {
  return <ComparePage />;
}
