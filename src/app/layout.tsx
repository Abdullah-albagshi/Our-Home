import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const arabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "بيتنا · Our Home",
  description: "Groceries, purchases and warranties for our home",
  appleWebApp: { capable: true, title: "بيتنا", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0a0d0d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // Arabic is the default; Providers switches lang/dir to the saved or device language after mount.
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${arabic.variable}`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
