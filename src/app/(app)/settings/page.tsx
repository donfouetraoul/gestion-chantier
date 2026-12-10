"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BackupPanel } from "@/components/BackupPanel";
import { APP_VERSION } from "@/lib/version";
import { parsePercent } from "@/lib/ledger";
import { setPercent, watchPercent } from "@/lib/ledgerDb";

/** Paramètres de l'application (super administrateur uniquement). */
export default function SettingsPage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const isSuper = profile?.role === "superadmin";
  const [current, setCurrent] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => (isSuper ? watchPercent((p) => { setCurrent(p); setValue((v) => (v === "" ? String(p).replace(".", ",") : v)); }) : undefined), [isSuper]);
  if (!profile) return null;
  if (!isSuper) return <p className="text-sm text-slate-500">Accès réservé au super administrateur.</p>;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const p = parsePercent(value);
    if (p === null) return setMsg({ ok: false, text: "Pourcentage invalide : entre 0 et 100, 2 décimales maximum (exemple : 2 ou 2,5)." });
    try { await setPercent(p); setMsg({ ok: true, text: `Taux enregistré : ${p} %. Il s'applique aux prochains projets facturés (l'historique ne change pas).` }); }
    catch { setMsg({ ok: false, text: "Enregistrement refusé ou impossible." }); }
  }

  return (
    <div className="max-w-md space-y-4">
      <h1 className="text-xl font-semibold">Paramètres</h1>
      <form onSubmit={save} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-medium">Frais de maintenance application</h2>
        <p className="text-sm text-slate-500">Pourcentage appliqué au montant TTC facturé, hors matériel fourni. Taux actuel : {current === null ? "…" : `${current} %`}.</p>
        <label className="block space-y-1 text-sm"><span>Pourcentage (%)</span>
          <input aria-label="Pourcentage" inputMode="decimal" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{msg.text}</p>}
        <button className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white">Enregistrer</button>
      </form>
      <BackupPanel who={profile.email} />
      <p className="text-xs text-slate-500">Version de l'application : {APP_VERSION}</p>
    </div>
  );
}
