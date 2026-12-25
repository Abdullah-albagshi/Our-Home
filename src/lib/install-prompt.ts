import { create } from "zustand";

/** Chrome's own install prompt. Safari has no such thing, so iPhones always need the steps. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

const INSTALLED_KEY = "app-installed";

interface InstallState {
  event: InstallPromptEvent | null;
  /** Installed from this browser. Safari never tells, so on iPhone this stays false. */
  installed: boolean;
  /** "Not now" was tapped. Kept in memory only, so the suggestion is back the next time the app opens. */
  later: boolean;
}

export const useInstallPrompt = create<InstallState>(() => ({ event: null, installed: false, later: false }));

function setInstalled(installed: boolean) {
  if (installed) localStorage.setItem(INSTALLED_KEY, "1");
  else localStorage.removeItem(INSTALLED_KEY);
  useInstallPrompt.setState({ installed });
}

/** Keeps the prompt for our Install button. Runs at launch: the browser offers it only once, early. */
export function listenForInstallPrompt() {
  useInstallPrompt.setState({ installed: localStorage.getItem(INSTALLED_KEY) === "1" });
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    useInstallPrompt.setState({ event: e as InstallPromptEvent });
    // Browsers only offer this while the app isn't installed, so it was removed since.
    setInstalled(false);
  });
  window.addEventListener("appinstalled", () => {
    useInstallPrompt.setState({ event: null });
    setInstalled(true);
  });
}

/** Shows the browser's install window. True when the person accepted. */
export async function promptInstall(): Promise<boolean> {
  const { event } = useInstallPrompt.getState();
  if (!event) return false;
  // A prompt can be shown only once.
  useInstallPrompt.setState({ event: null });
  const accepted = (await event.prompt()).outcome === "accepted";
  if (accepted) setInstalled(true);
  return accepted;
}
