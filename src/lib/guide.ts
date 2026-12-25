interface GuideStep {
  key: string;
  path: string;
  targets: readonly string[];
  placement?: "top" | "bottom";
}

/**
 * The steps of the in-app guide, in order. Each one opens `path` and highlights the first
 * element found with data-guide="<target>"; later targets are fallbacks for parts that are
 * not always on screen. No targets means a card in the middle of the screen.
 * Texts are in the i18n files under guide.steps.<key>.
 */
export const GUIDE_STEPS = [
  { key: "welcome", path: "/home", targets: [] },
  { key: "today", path: "/home", targets: ["today"] },
  { key: "spending", path: "/home", targets: ["spending"] },
  { key: "add", path: "/groceries", targets: ["grocery-add"] },
  { key: "common", path: "/groceries", targets: ["grocery-common"] },
  // The shopping buttons only show when there is something to buy.
  { key: "shop", path: "/groceries", targets: ["grocery-shop", "header"] },
  { key: "todos", path: "/todos", targets: ["todo-new"], placement: "top" },
  { key: "repeat", path: "/todos", targets: ["todo-repeat"] },
  { key: "purchases", path: "/purchases", targets: ["purchase-new"], placement: "top" },
  { key: "food", path: "/more", targets: ["more-food"] },
  { key: "money", path: "/more", targets: ["more-money"] },
  { key: "papers", path: "/more", targets: ["more-home"], placement: "top" },
  { key: "chat", path: "/more", targets: ["header-actions"] },
  { key: "invite", path: "/settings", targets: ["settings-invite"] },
  // Left out once the app is on the Home Screen.
  { key: "install", path: "/settings", targets: [] },
  { key: "notify", path: "/settings", targets: ["settings-notify"] },
  { key: "done", path: "/more", targets: [] },
] as const satisfies readonly GuideStep[];

export type GuideKey = (typeof GUIDE_STEPS)[number]["key"];
