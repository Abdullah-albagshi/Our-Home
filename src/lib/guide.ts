interface GuideStep {
  key: string;
  targets: readonly string[];
  placement?: "top" | "bottom";
}

/**
 * The tips for each screen, shown the first time someone new opens it. Each tip highlights the
 * first element found with data-guide="<target>"; later targets are fallbacks for parts that are
 * not always on screen. No targets means a card in the middle of the screen.
 * Keep it to three tips a screen. Texts are in the i18n files under guide.steps.<key>.
 */
export const GUIDES = {
  "/home": [
    { key: "welcome", targets: [] },
    { key: "today", targets: ["today"] },
    { key: "bell", targets: ["header-actions"] },
  ],
  "/groceries": [
    { key: "add", targets: ["grocery-add"] },
    { key: "common", targets: ["grocery-common"] },
    // The shopping buttons only show when there is something to buy.
    { key: "shop", targets: ["grocery-shop", "header"] },
  ],
  "/shopping": [{ key: "shopping", targets: ["header"] }],
  "/compare": [{ key: "compare", targets: ["header"] }],
  "/recurring": [{ key: "recurring", targets: ["header"] }],
  "/todos": [
    { key: "todos", targets: ["todo-new"], placement: "top" },
    { key: "repeat", targets: ["todo-repeat"] },
  ],
  "/todos/repeating": [{ key: "repeating", targets: ["header"] }],
  "/purchases": [{ key: "purchases", targets: ["purchase-new"], placement: "top" }],
  "/more": [{ key: "more", targets: ["more-food"] }],
  "/pantry": [{ key: "pantry", targets: ["header"] }],
  "/meals": [{ key: "meals", targets: ["header"] }],
  "/report": [{ key: "report", targets: ["header"] }],
  "/calendar": [{ key: "calendar", targets: ["header"] }],
  "/budgets": [{ key: "budgets", targets: ["header"] }],
  "/bills": [{ key: "bills", targets: ["header"] }],
  "/history": [{ key: "history", targets: ["header"] }],
  "/warranties": [{ key: "warranties", targets: ["header"] }],
  "/documents": [{ key: "documents", targets: ["header"] }],
  "/maintenance": [{ key: "maintenance", targets: ["header"] }],
  "/chat": [{ key: "chat", targets: ["header"] }],
  "/settings": [
    { key: "invite", targets: ["settings-invite"] },
    { key: "notify", targets: ["settings-notify"] },
  ],
} as const satisfies Record<string, readonly GuideStep[]>;

export type GuidePath = keyof typeof GUIDES;
export type GuideKey = (typeof GUIDES)[GuidePath][number]["key"];

/**
 * The guide this screen should show, or null. `seen` lists the screens already explained to this
 * person; it is missing for people who joined before the guides existed or turned them off.
 */
export function guideFor(pathname: string, seen: unknown): GuidePath | null {
  if (!Array.isArray(seen) || !Object.hasOwn(GUIDES, pathname) || seen.includes(pathname)) return null;
  return pathname as GuidePath;
}
