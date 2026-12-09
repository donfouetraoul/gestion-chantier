"use client";
import { useEffect, useMemo, useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { TransactionForm } from "@/components/TransactionForm";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { isAdminRole } from "@/lib/auth/rbac";
import type { ProjectExternalLine } from "@/lib/externals";
import { watchAllLines } from "@/lib/externalsDb";
import {
  categoryLabel, emptyTransaction, formatPct, projectResult, sumResults, transactionsToCsv, type ProjectResult, type Transaction, type TransactionDraft, type TxType,
} from "@/lib/finance";
import { deleteTransaction, saveTransaction, watchTransactions } from "@/lib/financeDb";
import { centsToInput, formatEuros } from "@/lib/users";
import { todayIso, type Project, type ProjectFinance } from "@/lib/projects";
import { watchFinances, watchProjects } from "@/lib/projectsDb";

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  const color = tone === "good" ? "text-emerald-700 dark:text-emerald-400" : tone === "bad" ? "text-red-600 dark:text-red-400" : "";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`whitespace-nowrap text-base font-semibold tabular-nums sm:text-lg ${color}`}>{value}</p>
    </div>
  );
}

const toneOf = (n: number): "good" | "bad" | undefined => (n > 0 ? "good" : n < 0 ? "bad" : undefined);

function Kpis({ r }: { r: ProjectResult }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Kpi label="Chiffre d'affaires TTC" value={formatEuros(r.revenue)} />
      <Kpi label="Encaissé" value={formatEuros(r.received)} />
      <Kpi label="Reste à encaisser" value={formatEuros(r.outstanding)} />
      <Kpi label="Coût matériaux" value={formatEuros(r.materialCost)} />
      <Kpi label="Coût main d'œuvre" value={formatEuros(r.laborCost)} />
      <Kpi label="Autres coûts" value={formatEuros(r.otherCost)} />
      <Kpi label="Marge réelle" value={formatEuros(r.margin)} tone={toneOf(r.margin)} />
      <Kpi label="Rentabilité" value={formatPct(r.marginPct)} tone={toneOf(r.margin)} />
      <Kpi label="Trésorerie (encaissé − décaissé)" value={formatEuros(r.cashBalance)} tone={toneOf(r.cashBalance)} />
    </div>
  );
}

function TxList({ txs, onEdit, onDelete }: { txs: Transaction[]; onEdit: (t: Transaction) => void; onDelete: (t: Transaction) => void }) {
  if (txs.length === 0) return <p className="text-sm text-slate-500">Aucune écriture.</p>;
  return (
    <ul className="space-y-1">
      {[...txs].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
          <span className="min-w-0"><span className="text-slate-500">{t.date}</span> · {categoryLabel(t.category)}{t.label ? ` · ${t.label}` : ""}</span>
          <span className="flex shrink-0 items-center gap-1">
            <strong className={`whitespace-nowrap tabular-nums ${t.type === "income" ? "text-emerald-700 dark:text-emerald-400" : ""}`}>{t.type === "income" ? "+" : "−"} {formatEuros(t.amount)}</strong>
            <KebabMenu label={`Actions pour ${t.label || categoryLabel(t.category)} du ${t.date}`} actions={[
              { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => onEdit(t) },
              { label: "Supprimer", icon: <Trash2 size={16} />, danger: true, onSelect: () => onDelete(t) },
            ]} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function FinancePage() {
  const { state } = useAuth();
  const profile = state.status === "ready" ? state.profile : null;
  const [projects, setProjects] = useState<Project[]>([]);
  const [finances, setFinances] = useState<Record<string, ProjectFinance>>({});
  const [lines, setLines] = useState<ProjectExternalLine[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState<{ id: string | null; draft: TransactionDraft } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const admin = !!profile && isAdminRole(profile.role);
  const uid = profile?.uid ?? "";
  useEffect(() => {
    if (!admin) return;
    const subs = [watchProjects("admin", uid, setProjects), watchFinances(setFinances), watchAllLines(setLines), watchTransactions(setTxs)];
    return () => subs.forEach((u) => u());
  }, [admin, uid]);

  const rows = useMemo(() => projects
    .filter((p) => showArchived || !p.archived)
    .map((p) => ({ p, r: projectResult(p, finances[p.id], lines.filter((l) => l.projectId === p.id), txs.filter((t) => t.projectId === p.id)) }))
    .sort((a, b) => a.p.name.localeCompare(b.p.name, "fr")), [projects, finances, lines, txs, showArchived]);
  const total = useMemo(() => {
    const t = sumResults(rows.map((x) => x.r));
    const general = txs.filter((x) => x.projectId === "" && x.type === "expense").reduce((s, x) => s + x.amount, 0);
    return { t, general };
  }, [rows, txs]);

  if (!profile) return null;
  if (!admin) return <p className="text-sm text-slate-500">Accès réservé à l'administrateur.</p>;

  const names = (id: string) => projects.find((p) => p.id === id)?.name ?? "Projet supprimé";
  const generalTxs = txs.filter((t) => t.projectId === "");
  const open = (type: TxType, projectId = "") => setForm({ id: null, draft: emptyTransaction(type, projectId, todayIso()) });
  const edit = (t: Transaction) => setForm({ id: t.id, draft: { projectId: t.projectId, type: t.type, category: t.category, amount: centsToInput(t.amount), date: t.date, label: t.label } });
  const remove = async (t: Transaction) => {
    if (!window.confirm("Supprimer cette écriture ?")) return;
    setError(null);
    try { await deleteTransaction(t.id); } catch { setError("Suppression refusée ou impossible."); }
  };
  function exportCsv() {
    const blob = new Blob([transactionsToCsv(txs, names)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ecritures-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Finances</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => open("expense")} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><Plus size={16} aria-hidden /> Dépense</button>
          <button onClick={() => open("income")} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"><Plus size={16} aria-hidden /> Revenu</button>
          <button onClick={exportCsv} disabled={txs.length === 0} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700"><Download size={16} aria-hidden /> Export CSV</button>
        </div>
      </div>
      <p className="text-sm text-slate-500">Tous les montants sont TTC. Marge = chiffre d'affaires − coûts engagés (dépenses saisies + rémunérations de l'équipe externe).</p>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <section aria-label="Total tous projets" className="space-y-2">
        <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Tous les projets</h2>
        <Kpis r={total.t} />
        {total.general > 0 && <p className="text-sm text-slate-500">Dépenses générales hors projet : {formatEuros(total.general)} (non comprises dans les marges ci-dessus).</p>}
      </section>

      <section aria-label="Résultat par projet" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">Par projet ({rows.length})</h2>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> archivés</label>
        </div>
        {rows.length === 0 && <p className="text-sm text-slate-500">Aucun projet.</p>}
        {rows.map(({ p, r }) => (
          <Accordion key={p.id} title={p.name}
            subtitle={`CA ${formatEuros(r.revenue)} · marge ${formatEuros(r.margin)} · ${formatPct(r.marginPct)}`}>
            <div className="space-y-3">
              <Kpis r={r} />
              {r.materialBudget > 0 && <p className="text-sm text-slate-500">Matériel prévu au devis : {formatEuros(r.materialBudget)} · dépensé : {formatEuros(r.materialCost)}</p>}
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Écritures</p>
                <button onClick={() => open("expense", p.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"><Plus size={14} aria-hidden /> Ajouter</button></div>
              <TxList txs={txs.filter((t) => t.projectId === p.id)} onEdit={edit} onDelete={remove} />
            </div>
          </Accordion>
        ))}
      </section>

      <Accordion title="Dépenses générales (hors projet)" subtitle={`${generalTxs.length} écriture(s)`}>
        <TxList txs={generalTxs} onEdit={edit} onDelete={remove} />
      </Accordion>

      {form && (
        <TransactionForm title={form.id ? "Modifier l'écriture" : form.draft.type === "income" ? "Nouveau revenu" : "Nouvelle dépense"}
          initial={form.draft} projects={projects.filter((p) => !p.archived).map((p) => ({ id: p.id, name: p.name }))} onClose={() => setForm(null)}
          onSave={(d, cents) => saveTransaction(form.id, d, cents, uid)} />
      )}
    </div>
  );
}
