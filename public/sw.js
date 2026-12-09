// Minimal service worker so Campusverse is installable. Network-first; no offline caching of game state.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
