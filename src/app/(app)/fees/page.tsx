"use client";
import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { Modal } from "@/components/ui/Modal";
import { isAdminRole } from "@/lib/auth/rbac";
import {
  KIND_LABELS, bySource, history, ledgerToCsv, sourceBalance, totals, type LedgerEntry,
} from "@/lib/ledger";
import { recalculateProject, recordPayment, watchLedger, watchPercent } from "@/lib/ledgerDb";
import { parseAmountCents } from "@/lib/money";
import { todayIso, type Project } from "@/lib/projects";
import { watchProjects } from "@/lib/projectsDb";
import { formatEuros } from "@/lib/users";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

function EntryList({ entries }: { entries: LedgerEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-slate-500">Aucune écriture.</p>;
  return (
    <ul className="space-y-1">
      {entries.map((e) => (
        <li key={e.id} className="rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 break-words"><span className="text-slate-500">{e.date}</span> · {KIND_LABELS[e.kind]}{e.sourceName && e.kind !== "payment" ? ` · ${e.sourceName}` : ""}</span>
            <strong className={`shrink-0 whitespace-nowrap tabular-nums ${e.amount < 0 ? "text-emerald-700 dark:text-emerald-400" : ""}`}>{e.amount < 0 ? "−" : "+"} {formatEuros(Math.abs(e.amount))}</strong>
          </div>
          {e.kind !== "payment" && e.percent > 0 && (
            <p className="break-words text-xs text-slate-500">TTC {formatEuros(e.billedAmount)} − matériel {formatEuros(e.materialAmount)} = base {formatEuros(e.baseAmount)} × {e.percent} %</p>
          )}
          {e.note && <p className="text-xs text-slate-500">{e.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function FeesPage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [percent, setPercent] = useState<number | null>(null);
  const [pay, setPay] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const admin = !!profile && isAdminRole(profile.role);
  const isSuper = profile?.role === "superadmin";
  const uid = profile?.uid ?? "";
  useEffect(() => {
    if (!admin) return;
    const subs = [watchLedger(setEntries), watchPercent(setPercent), watchProjects("admin", uid, setProjects)];
    return () => subs.forEach((u) => u());
  }, [admin, uid]);

  const t = useMemo(() => totals(entries), [entries]);
  const rows = useMemo(() => bySource(entries), [entries]);
  if (!profile) return null;
  if (!admin) return <p className="text-sm text-slate-500">Accès réservé à l'administrateur.</p>;

  async function run(a: () => Promise<void>) {
    setError(null); setInfo(null);
    try { await a(); } catch { setError("Action refusée ou impossible."); }
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    const cents = parseAmountCents(amount);
    if (cents === null || cents <= 0) return setError("Montant invalide (exemple : 150,00).");
    await run(() => recordPayment(cents, note, uid));
    setPay(false); setAmount(""); setNote("");
  }

  const recalc = (projectId: string) => {
    const p = projects.find((x) => x.id === projectId);
    if (!p) return setError("Projet introuvable.");
    if (p.status !== "invoiced") return setError("Seul un projet « Facturé » peut être recalculé.");
    return run(async () => {
      const delta = await recalculateProject(p, uid);
      setInfo(delta === 0 ? "Aucun écart : le calcul est déjà à jour." : `Écart enregistré : ${delta > 0 ? "+" : "−"} ${formatEuros(Math.abs(delta))}.`);
    });
  };

  function exportCsv() {
    const blob = new Blob([ledgerToCsv(entries)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `frais-maintenance-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Frais de maintenance application</h1>
        <div className="flex gap-2">
          {isSuper && <button onClick={() => setPay(true)} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">Enregistrer un règlement</button>}
          <button onClick={exportCsv} disabled={entries.length === 0} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700"><Download size={16} aria-hidden /> Export CSV</button>
        </div>
      </div>
      <p className="text-sm text-slate-500">
        Taux en vigueur : <strong>{percent === null ? "…" : `${percent} %`}</strong>. Frais = (montant TTC facturé − matériel fourni, s'il est inclus) × taux, calculés quand un projet passe à « Facturé ».
      </p>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {info && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p>}

      <section aria-label="Compte Maintenance Application" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[["Frais cumulés", t.accrued], ["Réglé", t.paid], ["Reste dû", t.due]].map(([label, v]) => (
          <div key={label as string} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="whitespace-nowrap text-lg font-semibold tabular-nums">{formatEuros(v as number)}</p>
          </div>
        ))}
      </section>

      <section aria-label="Détail par projet" className="space-y-2">
        <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Détail par projet / contrat ({rows.length})</h2>
        {rows.length === 0 && <p className="text-sm text-slate-500">Aucun frais pour l'instant : ils apparaissent quand un projet passe à « Facturé ».</p>}
        {rows.map((r) => (
          <Accordion key={`${r.sourceType}:${r.sourceId}`} title={r.sourceName || "Projet supprimé"} subtitle={`${r.sourceType === "contract" ? "Contrat" : "Projet"} · dernier mouvement ${r.lastDate}`}
            actions={<strong className="shrink-0 whitespace-nowrap pr-1 tabular-nums">{formatEuros(sourceBalance(entries, r.sourceType, r.sourceId))}</strong>}>
            <div className="space-y-2">
              {isSuper && r.sourceType === "project" && (
                <button onClick={() => recalc(r.sourceId)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"><RefreshCw size={14} aria-hidden /> Recalculer avec les montants et le taux actuels</button>
              )}
              <EntryList entries={history(entries, { sourceType: r.sourceType, sourceId: r.sourceId })} />
            </div>
          </Accordion>
        ))}
      </section>

      <Accordion title="Historique complet" subtitle={`${entries.length} écriture(s)`}>
        <EntryList entries={history(entries)} />
      </Accordion>

      {pay && (
        <Modal title="Enregistrer un règlement" onClose={() => setPay(false)}>
          <form onSubmit={submitPayment} className="space-y-3">
            <label className="block space-y-1 text-sm"><span>Montant reçu (€)</span>
              <input aria-label="Montant reçu" inputMode="decimal" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="150,00" /></label>
            <label className="block space-y-1 text-sm"><span>Note (facultatif)</span>
              <input aria-label="Note" className={field} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex : virement du 12/01" /></label>
            <button className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white">Enregistrer</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
