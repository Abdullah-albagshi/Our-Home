// Minimal service worker: makes the app installable and is the place
// where push notifications (warranty reminders) will be handled later.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
