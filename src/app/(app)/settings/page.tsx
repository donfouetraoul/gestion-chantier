"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BackupPanel } from "@/components/BackupPanel";
import { CompanyPanel } from "@/components/CompanyPanel";
import { FeesPanel } from "@/components/FeesPanel";
import { isAdminRole } from "@/lib/auth/rbac";
import { dbErrorMessage } from "@/lib/dbErrors";
import { DEFAULT_FEE_SETTINGS, FEE_MODE_LABELS, isFlat, parsePercent, type FeeMode, type FeeSettings } from "@/lib/ledger";
import { updateFeeSettings, watchFeeSettings } from "@/lib/ledgerDb";
import { parseAmountCents } from "@/lib/money";
import { todayIso } from "@/lib/projects";
import { centsToInput } from "@/lib/users";
import { APP_VERSION } from "@/lib/version";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900";

/** Mode de facturation des frais de maintenance (super administrateur). */
function FeeModeForm() {
  const [cur, setCur] = useState<FeeSettings>(DEFAULT_FEE_SETTINGS);
  const [mode, setMode] = useState<FeeMode>("percent");
  const [percent, setPercent] = useState("");
  const [flat, setFlat] = useState("");
  const [start, setStart] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [init, setInit] = useState(false);

  useEffect(() => watchFeeSettings((s) => {
    setCur(s);
    setInit((done) => {
      if (!done) {
        setMode(s.mode); setPercent(String(s.percent).replace(".", ","));
        setFlat(s.flatAmount ? centsToInput(s.flatAmount) : ""); setStart(s.start || todayIso().slice(0, 7));
      }
      return true;
    });
  }), []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const p = parsePercent(percent);
    if (p === null) return setMsg({ ok: false, text: "Pourcentage invalide : entre 0 et 100, 2 décimales maximum (exemple : 2 ou 2,5)." });
    const patch: Parameters<typeof updateFeeSettings>[0] = { mode, percent: p };
    if (isFlat(mode)) {
      const cents = parseAmountCents(flat);
      if (cents === null || cents <= 0) return setMsg({ ok: false, text: "Montant du forfait invalide (exemple : 50,00)." });
      if (!/^\d{4}-\d{2}$/.test(start)) return setMsg({ ok: false, text: "Choisissez le mois de départ du forfait." });
      patch.flatAmount = cents; patch.start = start;
    }
    try {
      await updateFeeSettings(patch);
      setMsg({ ok: true, text: mode === "percent"
        ? `Mode pourcentage enregistré : ${p} %. Il s'applique aux prochains projets facturés (l'historique ne change pas).`
        : `${FEE_MODE_LABELS[mode]} enregistré. Les périodes dues sont inscrites automatiquement ; plus aucun pourcentage n'est calculé sur les projets et contrats.` });
    } catch (err) { setMsg({ ok: false, text: dbErrorMessage(err, "Enregistrement") }); }
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-medium">Mode de facturation des frais de maintenance</h2>
      <p className="text-sm text-slate-500">Actuel : <strong>{FEE_MODE_LABELS[cur.mode]}</strong>{cur.mode === "percent" ? ` (${cur.percent} %)` : ""}. Un changement ne modifie jamais les écritures déjà passées.</p>
      <div role="radiogroup" aria-label="Mode de facturation" className="grid grid-cols-3 gap-2">
        {(Object.keys(FEE_MODE_LABELS) as FeeMode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
            className={`rounded-lg border px-2 py-2 text-sm ${mode === m ? "border-brand-600 bg-brand-600/10 font-medium text-brand-700 dark:text-orange-400" : "border-slate-300 dark:border-slate-700"}`}>
            {FEE_MODE_LABELS[m]}
          </button>
        ))}
      </div>
      {mode === "percent" ? (
        <label className="block space-y-1 text-sm"><span>Pourcentage (%)</span>
          <input aria-label="Pourcentage" inputMode="decimal" className={input} value={percent} onChange={(e) => setPercent(e.target.value)} />
          <span className="text-xs text-slate-500">Appliqué au TTC facturé hors matériel fourni.</span></label>
      ) : (
        <div className="space-y-3">
          <label className="block space-y-1 text-sm"><span>Montant du forfait {mode === "monthly" ? "par mois" : "par an"} (€ TTC)</span>
            <input aria-label="Montant du forfait" inputMode="decimal" className={input} value={flat} onChange={(e) => setFlat(e.target.value)} placeholder="50,00" /></label>
          <label className="block space-y-1 text-sm"><span>Premier mois facturé</span>
            <input aria-label="Premier mois facturé" type="month" className={input} value={start} onChange={(e) => setStart(e.target.value)} />
            <span className="text-xs text-slate-500">{mode === "annual" ? "Un forfait par année à partir de l'année de ce mois." : "Un forfait par mois à partir de ce mois."}</span></label>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{msg.text}</p>}
      <button className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white">Enregistrer</button>
    </form>
  );
}

/** Paramètres : frais de maintenance (administrateur : consultation ; super administrateur : réglages et règlements), sauvegarde. */
export default function SettingsPage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  if (!profile) return null;
  if (!isAdminRole(profile.role)) return <p className="text-sm text-slate-500">Accès réservé à l'administrateur.</p>;
  const isSuper = profile.role === "superadmin";
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Paramètres</h1>
      <CompanyPanel />
      {isSuper && <FeeModeForm />}
      <FeesPanel />
      <BackupPanel who={profile.email} />
      <p className="text-xs text-slate-500">Version de l'application : {APP_VERSION}</p>
    </div>
  );
}
