// Service worker: makes the app installable, opens it fast from the phone's own copy, and shows
// push notifications (groceries added, to-dos, warranty reminders). On iPhone this needs the app
// added to the Home Screen (iOS 16.4+).
//
// Caching, so a Home Screen launch doesn't wait on the network:
// - Pages (HTML): served from the saved copy at once, refreshed in the background for next time.
//   After a deploy the old page opens once and the "New version available" toast offers the update
//   (UpdateNotice clears the "pages" cache before reloading so the update loads fresh).
// - /_next/static, fonts, icons, splash: file names change with every deploy, so the saved copy is kept.
// - API routes, Supabase data, RSC requests: always network (data is cached by the app itself).
const PAGES = "pages";
const ASSETS = "assets-v1";
// Files shared into the app from Android/desktop, kept until the /share screen picks them up.
const SHARE = "share-inbox";
const KEEP = [PAGES, ASSETS, SHARE];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (!KEEP.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

const isAsset = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/fonts/") ||
  url.pathname.startsWith("/splash/") ||
  url.pathname.startsWith("/themes/") ||
  /^\/(icon|apple-touch-icon)[\w-]*\.png$/.test(url.pathname);

async function fromCacheOrNetwork(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  // A missing file means the saved pages point at a deploy that is gone: load pages fresh next time.
  else if (res.status === 404) await caches.delete(PAGES);
  return res;
}

async function page(event) {
  const url = new URL(event.request.url);
  const key = url.origin + url.pathname;
  const cache = await caches.open(PAGES);
  const network = fetch(event.request).then(async (res) => {
    // Only plain pages: never cache a redirect (sign-in) or an error.
    if (res.ok && res.type === "basic" && !res.redirected) await cache.put(key, res.clone());
    return res;
  });
  const hit = await cache.match(key);
  if (hit) {
    event.waitUntil(network.catch(() => {}));
    return hit;
  }
  return network;
}

// Web Share Target (manifest share_target): the share sheet POSTs the shared title, text, link
// and files here. Files wait in a cache; the rest goes to /share in the address.
async function receiveShare(request) {
  const form = await request.formData();
  await caches.delete(SHARE);
  const cache = await caches.open(SHARE);
  const files = form.getAll("files").filter((f) => typeof f === "object" && f.size > 0);
  await Promise.all(
    files.map((f, i) =>
      cache.put(
        `/share-inbox/${i}`,
        new Response(f, { headers: { "content-type": f.type || "application/octet-stream", "x-file-name": encodeURIComponent(f.name || "") } }),
      ),
    ),
  );
  const query = new URLSearchParams();
  for (const key of ["title", "text", "url"]) {
    const value = form.get(key);
    if (typeof value === "string" && value.trim()) query.set(key, value);
  }
  if (files.length) query.set("files", String(files.length));
  return Response.redirect(new URL(`/share?${query}`, self.location.origin).href, 303);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === "POST" && url.origin === self.location.origin && url.pathname === "/share-target")
    return event.respondWith(receiveShare(request));
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") return event.respondWith(page(event));
  if (isAsset(url)) return event.respondWith(fromCacheOrNetwork(request));
});

async function closeCall(callId) {
  try {
    for (const n of await self.registration.getNotifications()) if (n.data && n.data.callId === callId) n.close();
  } catch {
    // Some browsers can't list notifications; the older ones just stay.
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "بيتنا";
  // Home Screen icon count, when the server sends one (e.g. unread chat messages).
  if (typeof data.badge === "number" && self.navigator && "setAppBadge" in self.navigator) {
    const badge = data.badge > 0 ? self.navigator.setAppBadge(data.badge) : self.navigator.clearAppBadge();
    event.waitUntil(badge.catch(() => {}));
  }
  // A new version is out: open it straight away instead of the saved pages of the old one.
  if (data.fresh) event.waitUntil(caches.delete(PAGES));
  event.waitUntil(
    (async () => {
      // A call rings by sending its notification again; keep only the newest one of it.
      if (data.callId) await closeCall(data.callId);
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: data.tag,
        renotify: Boolean(data.tag),
        ...(data.vibrate ? { vibrate: data.vibrate, requireInteraction: true } : {}),
        data: { url: data.url || "/", callId: data.callId },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const callId = event.notification.data && event.notification.data.callId;
  if (callId) event.waitUntil(closeCall(callId));
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});

