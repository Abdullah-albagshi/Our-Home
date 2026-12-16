import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "بيتنا · Our Home",
    short_name: "بيتنا",
    description: "Groceries, purchases and warranties for our home",
    start_url: "/groceries",
    display: "standalone",
    dir: "auto",
    background_color: "#faf5ee",
    theme_color: "#faf5ee",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
