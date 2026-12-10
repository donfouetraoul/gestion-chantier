"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { downloadBackup, exportBackup } from "@/lib/backup";

/** Sauvegarde manuelle : télécharge toutes les données dans un fichier JSON (gratuit, sans serveur). */
export function BackupPanel({ who }: { who: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true); setMsg(null);
    try {
      const b = await exportBackup(who);
      const name = downloadBackup(b);
      const total = Object.values(b.counts).reduce((a, n) => a + n, 0);
      const errs = Object.keys(b.errors);
      setMsg({ ok: errs.length === 0, text: `${name} : ${total} éléments enregistrés.${errs.length ? ` Non exportés (droits) : ${errs.join(", ")}.` : ""}` });
    } catch { setMsg({ ok: false, text: "Sauvegarde impossible (connexion ?)." }); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-medium">Sauvegarde des données</h2>
      <p className="text-sm text-slate-500">Télécharge un fichier avec les clients, projets, finances, devis, contrats… À faire régulièrement (ex. chaque semaine) et à garder hors du téléphone. Les photos de tâches ne sont pas incluses.</p>
      <button onClick={run} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        <Download size={16} aria-hidden /> {busy ? "Sauvegarde…" : "Sauvegarder maintenant"}
      </button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{msg.text}</p>}
    </div>
  );
}
