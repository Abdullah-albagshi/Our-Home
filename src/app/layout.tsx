import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Providers } from "@/components/Providers";
import { DEFAULT_THEME, themeBootScript } from "@/lib/themes";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

// iPhone screens in CSS points (width, height, pixel ratio); matching PNGs are in public/splash
// (made by scripts/make-splash.py). The splash uses the Warm background, the app's default theme.
const SPLASH_SCREENS = [
  [440, 956, 3], [430, 932, 3], [428, 926, 3], [420, 912, 3], [414, 896, 3], [414, 896, 2],
  [414, 736, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3], [375, 667, 2],
] as const;
const SPLASH_IMAGES = SPLASH_SCREENS.map(([w, h, ratio]) => ({
  url: `/splash/${w * ratio}x${h * ratio}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
}));

export const metadata: Metadata = {
  title: "بيتنا · Our Home",
  description: "Groceries, purchases and warranties for our home",
  // startupImage: the splash iPhone shows while a Home Screen launch loads (instead of a black screen).
  // iOS reads these when the app is added to the Home Screen.
  appleWebApp: { capable: true, title: "بيتنا", statusBarStyle: "default", startupImage: SPLASH_IMAGES },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#faf5ee",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Arabic is the default; Providers switches lang/dir to the saved or device language after mount.
    <html lang="ar" dir="rtl" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme and language before first paint. A plain inline script runs
            while the page parses; next/script's beforeInteractive waits for the JS bundle. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className={`${geistSans.variable} ${arabic.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
