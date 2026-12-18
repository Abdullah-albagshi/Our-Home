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
    // Android and desktop Chrome list the app in their share sheet. iPhone web apps can't be
    // share targets, so there the share-sheet script from Settings calls /api/shortcut/share.
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "files", accept: ["image/*", "application/pdf"] }],
      },
    },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
