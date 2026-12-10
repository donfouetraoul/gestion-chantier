/**
 * Service worker (Phase 12).
 * - pages : réseau d'abord ; hors connexion → même page en cache, sinon tableau de bord en cache, sinon page « hors ligne » ;
 * - fichiers de l'application (/_next/static, hachés) : cache d'abord ;
 * - icônes et images : cache d'abord, rafraîchis en arrière-plan ;
 * - mise à jour : la nouvelle version attend ; l'application propose « Actualiser » (message SKIP_WAITING).
 * Les données (Firestore) ont leur propre cache hors ligne et ne passent pas ici (autre domaine).
 */
export const SW_SOURCE = `
const CACHE = "chantier-v2";
const SCOPE = self.registration.scope;
const OFFLINE = SCOPE + "offline/";
const HOME = SCOPE + "dashboard/";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all([OFFLINE, HOME].map((u) => c.add(u).catch(() => undefined)))));
});
self.addEventListener("message", (e) => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return res; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.includes("/_next/static/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }
  if (/\\.(png|svg|ico|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/manifest.webmanifest")) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => put(req, res)).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => put(req, res)).catch(() =>
        caches.match(req).then((hit) => hit || caches.match(HOME)).then((hit) => hit || caches.match(OFFLINE))),
    );
  }
});
`;

