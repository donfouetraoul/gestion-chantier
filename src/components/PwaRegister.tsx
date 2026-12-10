"use client";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * Enregistre le service worker (hors développement), vérifie les mises à jour quand l'application revient au premier plan,
 * et propose « Actualiser » dès qu'une nouvelle version est prête (l'application ne change jamais sous vos doigts).
 */
export function PwaRegister() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
    let reg: ServiceWorkerRegistration | undefined;
    const watch = (r: ServiceWorkerRegistration) => {
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener("updatefound", () => {
        const w = r.installing;
        w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) setWaiting(w); });
      });
    };
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).then((r) => { reg = r; watch(r); }).catch(() => undefined);
    const check = () => { if (document.visibilityState === "visible") reg?.update().catch(() => undefined); };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  function refresh() {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    waiting.postMessage("SKIP_WAITING");
  }

  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-3 top-3 z-50 flex items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
      <span>Une nouvelle version est disponible.</span>
      <button onClick={refresh} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 font-medium"><RefreshCw size={14} aria-hidden /> Actualiser</button>
    </div>
  );
}
