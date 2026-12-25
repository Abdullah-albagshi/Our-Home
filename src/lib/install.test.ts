import { describe, expect, it } from "vitest";
import ar from "./i18n/ar.json";
import en from "./i18n/en.json";
import { detectInstallDevice, iosVersion, INSTALL_CHOICES, INSTALL_STEPS, shouldOfferInstall } from "./install";

const iphone = (os: string, rest: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
const android = (rest: string, extra = "") => `Mozilla/5.0 (Linux; Android 16; K${extra}) AppleWebKit/537.36 (KHTML, like Gecko) ${rest}`;
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

describe("detectInstallDevice", () => {
  it.each([
    // The iOS number stays at 18_6 from iOS 26 on.
    ["ios27", iphone("18_6", "Version/27.0 Mobile/15E148 Safari/604.1")],
    ["ios27", iphone("18_6", "Version/28.1 Mobile/15E148 Safari/604.1")],
    ["ios26", iphone("18_6", "Version/26.2 Mobile/15E148 Safari/604.1")],
    ["ios18", iphone("18_6", "Version/18.6 Mobile/15E148 Safari/604.1")],
    ["ios18", iphone("17_5", "Version/17.5 Mobile/15E148 Safari/604.1")],
    ["iosChrome", iphone("26_0_0", "CriOS/138.0.7204.119 Mobile/15E148 Safari/604.1")],
    ["iosOther", iphone("26_0", "FxiOS/140.2 Mobile/15E148 Safari/604.1")],
    ["iosOther", iphone("26_0", "Mobile/15E148 Instagram 400.0")],
    ["androidChrome", android("Chrome/150.0.0.0 Mobile Safari/537.36")],
    ["samsung", android("SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36")],
    ["androidFirefox", "Mozilla/5.0 (Android 16; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0"],
    ["androidOther", android("Version/4.0 Chrome/150.0.0.0 Mobile Safari/537.36", "; wv")],
  ])("%s", (device, ua) => {
    expect(detectInstallDevice(ua, 5)).toBe(device);
  });

  it("tells an iPad from a Mac by its touch screen", () => {
    expect(detectInstallDevice(mac, 5)).toBe("ipad");
    expect(detectInstallDevice(mac, 0)).toBeNull();
  });
});

describe("iosVersion", () => {
  it("reads Safari's version, and the iOS number elsewhere", () => {
    expect(iosVersion(iphone("18_6", "Version/27.0 Mobile/15E148 Safari/604.1"))).toBe("27");
    expect(iosVersion(iphone("18_6", "Version/26.2 Mobile/15E148 Safari/604.1"))).toBe("26.2");
    expect(iosVersion(iphone("26_0_0", "CriOS/138.0.7204.119 Mobile/15E148 Safari/604.1"))).toBe("26");
    expect(iosVersion(android("Chrome/150.0.0.0 Mobile Safari/537.36"))).toBeNull();
  });
});

describe("install texts", () => {
  it("covers every device and step in both languages", () => {
    const steps = [...new Set(Object.values(INSTALL_STEPS).flat())].sort();
    for (const { install } of [ar, en]) {
      expect(Object.keys(install.steps).sort()).toEqual(steps);
      expect(Object.keys(install.devices).sort()).toEqual([...INSTALL_CHOICES].sort());
    }
  });
});

describe("shouldOfferInstall", () => {
  const base = { standalone: false, installed: false, canPrompt: false, device: null };

  it("stays on phones until the app is installed", () => {
    expect(shouldOfferInstall({ ...base, device: "ios27" })).toBe(true);
    expect(shouldOfferInstall({ ...base, device: "androidChrome", canPrompt: true })).toBe(true);
    expect(shouldOfferInstall({ ...base, device: "androidChrome", installed: true })).toBe(false);
    expect(shouldOfferInstall({ ...base, device: "ios27", standalone: true })).toBe(false);
  });

  it("shows on a computer only when its browser can install the app", () => {
    expect(shouldOfferInstall(base)).toBe(false);
    expect(shouldOfferInstall({ ...base, canPrompt: true })).toBe(true);
  });
});
