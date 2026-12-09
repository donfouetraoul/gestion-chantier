"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, validateTransaction, type TransactionDraft } from "@/lib/finance";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

/** Saisie d'un revenu ou d'une dépense TTC (administrateur). */
export function TransactionForm({ title, initial, projects, onSave, onClose }: {
  title: string; initial: TransactionDraft; projects: { id: string; name: string }[];
  onSave: (d: TransactionDraft, cents: number) => Promise<void>; onClose: () => void;
}) {
  const [d, setD] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof TransactionDraft>(k: K, v: TransactionDraft[K]) => setD((p) => ({ ...p, [k]: v }));
  const cats = d.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error: err, cents } = validateTransaction(d);
    if (err) return setError(err);
    setBusy(true);
    try { await onSave(d, cents); onClose(); } catch { setError("Enregistrement refusé ou impossible."); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1 text-sm"><span>Projet{d.type === "expense" ? " (facultatif : dépense générale)" : ""}</span>
          <select aria-label="Projet" className={field} value={d.projectId} onChange={(e) => set("projectId", e.target.value)}>
            <option value="">{d.type === "expense" ? "Dépense générale (hors projet)" : "— choisir —"}</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-sm"><span>Catégorie</span>
            <select aria-label="Catégorie" className={field} value={d.category} onChange={(e) => set("category", e.target.value as TransactionDraft["category"])}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span>Date</span>
            <input aria-label="Date" type="date" className={field} value={d.date} onChange={(e) => set("date", e.target.value)} /></label>
        </div>
        <label className="block space-y-1 text-sm"><span>Montant TTC (€)</span>
          <input aria-label="Montant TTC" inputMode="decimal" className={field} value={d.amount} onChange={(e) => set("amount", e.target.value)} placeholder="1 200,00" /></label>
        <label className="block space-y-1 text-sm"><span>Libellé</span>
          <input aria-label="Libellé" className={field} value={d.label} maxLength={120} onChange={(e) => set("label", e.target.value)} placeholder="ex : Câbles et prises chez Leroy Merlin" /></label>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Enregistrer</button>
      </form>
    </Modal>
  );
}
