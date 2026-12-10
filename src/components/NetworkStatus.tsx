"use client";
import { useEffect, useState } from "react";
import { CloudOff, Wifi } from "lucide-react";

/** Bandeau hors ligne / connexion rétablie. Les modifications faites hors ligne sont gardées sur l'appareil (cache Firestore). */
export function NetworkStatus() {
  const [online, setOnline] = useState(true);
  const [back, setBack] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const on = () => { setOnline(true); setBack(true); timer = setTimeout(() => setBack(false), 3500); };
    const off = () => { clearTimeout(timer); setBack(false); setOnline(false); };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearTimeout(timer); };
  }, []);

  if (online && !back) return null;
  return online ? (
    <p role="status" className="flex items-center gap-2 bg-emerald-600 px-4 py-1.5 text-sm text-white"><Wifi size={16} aria-hidden /> Connexion rétablie : vos modifications sont envoyées.</p>
  ) : (
    <p role="status" className="flex items-center gap-2 bg-slate-800 px-4 py-1.5 text-sm text-white"><CloudOff size={16} aria-hidden /> Hors ligne : vos modifications restent sur l'appareil et partiront au retour du réseau.</p>
  );
}
