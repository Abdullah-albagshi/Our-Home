import { create } from "zustand";

/** Chrome's own install prompt. Safari has no such thing, so iPhones always need the steps. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

export const useInstallPrompt = create<{ event: InstallPromptEvent | null }>(() => ({ event: null }));

/** Keeps the prompt for our Install button. Runs at launch: the browser offers it only once, early. */
export function listenForInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    useInstallPrompt.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => useInstallPrompt.setState({ event: null }));
}

export async function promptInstall() {
  const { event } = useInstallPrompt.getState();
  if (!event) return;
  // A prompt can be shown only once.
  useInstallPrompt.setState({ event: null });
  await event.prompt();
}
