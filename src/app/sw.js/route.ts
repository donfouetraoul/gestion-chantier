export const dynamic = "force-static";

/**
 * Service worker minimal : permet l'installation et ouvre l'application même sans réseau.
 * - pages : réseau d'abord, copie en cache si hors connexion ;
 * - fichiers de l'application (/_next/static, hachés) : cache d'abord.
 * Les données (Firestore) ont leur propre cache hors ligne et ne passent pas ici (autre domaine).
 */
const SW = `
const CACHE = "chantier-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/_next/static/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return res; })));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return res; }).catch(() => caches.match(req).then((hit) => hit || caches.match(self.registration.scope))));
  }
});
`;

export function GET() {
  return new Response(SW, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache" } });
}
