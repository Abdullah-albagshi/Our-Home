/**
 * How to add the app to the Home Screen on each phone. iPhones differ by iOS version because
 * Safari moved its Share button; on Android the steps depend on the browser, not on the version.
 * Texts are in the i18n files under install.steps.<step>.
 */
export const INSTALL_STEPS = {
  // Safari 27: Share is behind the page menu (three lines) at the start of the address bar.
  ios27: ["pageMenu", "share", "viewMore", "addToHome", "addWebApp"],
  // Safari 26: Share is behind the "more" button (three dots) at the end of the address bar.
  ios26: ["moreButton", "share", "viewMore", "addToHome", "addWebApp"],
  ios18: ["shareBar", "scrollToAdd", "add"],
  ipad: ["shareTop", "viewMoreIfShown", "addToHome", "add"],
  iosChrome: ["chromeShare", "viewMoreIfShown", "addToHome", "add"],
  iosOther: ["openInSafari"],
  androidChrome: ["chromeMenu", "chromeInstall", "confirmInstall"],
  samsung: ["samsungMenu", "samsungAdd", "confirmAdd"],
  androidFirefox: ["firefoxMenu", "firefoxInstall", "confirmAdd"],
  androidOther: ["openInChrome"],
} as const;

export type InstallDevice = keyof typeof INSTALL_STEPS;
export type InstallStep = (typeof INSTALL_STEPS)[InstallDevice][number];

/** The order in the picker. The "open in Safari/Chrome" cases are only ever detected, not picked. */
export const INSTALL_CHOICES: InstallDevice[] = [
  "ios27",
  "ios26",
  "ios18",
  "ipad",
  "iosChrome",
  "androidChrome",
  "samsung",
  "androidFirefox",
];

/**
 * Which steps fit this browser, or null on a computer. From iOS 26 on Safari reports a frozen
 * "iPhone OS 18_6", so the iOS version is read from Safari's own "Version/27.0", which matches it.
 */
export function detectInstallDevice(ua: string, touchPoints = 0): InstallDevice | null {
  // An iPad asks for desktop pages by default and calls itself a Mac; Macs have no touch screen.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  if (ipad || /iPhone|iPod/.test(ua)) {
    if (/CriOS/.test(ua)) return "iosChrome";
    const safari = /Version\/(\d+)[\d.]* (?:Mobile\/\w+ )?Safari\//.exec(ua);
    // Other browsers, and pages opened inside apps such as Instagram.
    if (!safari || /FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|GSA\/|FBAN|FBAV|Instagram|Snapchat/.test(ua)) return "iosOther";
    if (ipad) return "ipad";
    const version = Number(safari[1]);
    return version >= 27 ? "ios27" : version >= 26 ? "ios26" : "ios18";
  }
  if (/Android/.test(ua)) {
    if (/; wv\)|FBAN|FBAV|Instagram|Snapchat/.test(ua)) return "androidOther";
    if (/SamsungBrowser/.test(ua)) return "samsung";
    if (/Firefox/.test(ua)) return "androidFirefox";
    return "androidChrome";
  }
  return null;
}

/**
 * Whether to suggest installing. Phones always have steps to show. A computer only gets the
 * suggestion when its browser can install the app itself, which also means it isn't installed yet.
 */
export function shouldOfferInstall(s: {
  standalone: boolean;
  installed: boolean;
  canPrompt: boolean;
  device: InstallDevice | null;
}): boolean {
  if (s.standalone || s.installed) return false;
  return s.canPrompt || s.device !== null;
}

/** The iPhone or iPad version as people know it ("27", "18.6"), or null when the browser hides it. */
export function iosVersion(ua: string): string | null {
  // Safari's own version is the iOS version; other browsers still report the real iOS number.
  const safari = /Version\/(\d+(?:\.\d+)?)/.exec(ua);
  if (safari) return safari[1].replace(/\.0$/, "");
  const os = /(?:iPhone )?OS (\d+)_(\d+)/.exec(ua);
  return os ? (os[2] === "0" ? os[1] : `${os[1]}.${os[2]}`) : null;
}
