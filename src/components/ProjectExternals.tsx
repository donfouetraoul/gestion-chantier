"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { KIND_LABELS, summarizeLines, type External, type ExternalKind, type ProjectExternalLine } from "@/lib/externals";
import { addLine, createExternal, deleteLine, updateLine, watchExternals } from "@/lib/externalsDb";
import { parseAmountCents } from "@/lib/money";
import { formatEuros } from "@/lib/users";

const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";
const NEW = "__new__";

/** Intervenants et fournisseurs externes du projet + montant TTC prévu pour chacun (administrateur uniquement). */
export function ProjectExternals({ projectId, lines, uid }: { projectId: string; lines: ProjectExternalLine[]; uid: string }) {
  const [directory, setDirectory] = useState<External[]>([]);
  const [pick, setPick] = useState("");
  const [newName, setNewName] = useState("");
  const [newKind, setNewKind] = useState<ExternalKind>("worker");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => watchExternals(setDirectory), []);
  const sum = summarizeLines(lines);

  async function run(a: () => Promise<void>): Promise<boolean> {
    setError(null);
    try { await a(); return true; } catch { setError("Action refusée ou impossible."); return false; }
  }

  async function add() {
    const cents = amount.trim() === "" ? 0 : parseAmountCents(amount);
    if (cents === null) return setError("Montant invalide (exemple : 1 200,00).");
    if (!pick) return setError("Choisissez une personne.");
    let ok = false;
    if (pick === NEW) {
      const name = newName.trim();
      if (!name) return setError("Saisissez le nom de la personne.");
      ok = await run(async () => {
        const id = await createExternal({ kind: newKind, name, phone: "", email: "", trade: "", notes: "" }, uid);
        await addLine(projectId, { id, name, kind: newKind }, label, cents, uid);
      });
    } else {
      const e = directory.find((x) => x.id === pick);
      if (!e) return setError("Personne introuvable.");
      ok = await run(() => addLine(projectId, e, label, cents, uid));
    }
    if (ok) { setPick(""); setNewName(""); setLabel(""); setAmount(""); setAdding(false); }
  }

  return (
    <section aria-label="Équipe externe" className="space-y-2 rounded-xl border border-violet-300 p-3 dark:border-violet-800">
      <p className="font-medium">Équipe externe et rémunérations (TTC)</p>
      <p className="text-slate-500">Personnes sans accès à l'application, suivies pour ce projet. Montant forfaitaire TTC, pas de taux horaire.</p>
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {lines.length === 0 && <p className="text-slate-500">Aucune personne rattachée.</p>}
      <ul className="space-y-1">
        {lines.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <span className="min-w-0"><strong>{l.externalName}</strong> <span className="text-slate-500">({KIND_LABELS[l.kind]}{l.label ? ` · ${l.label}` : ""})</span></span>
            <span className="flex items-center gap-2">
              <span>{formatEuros(l.amount)}</span>
              <label className="flex items-center gap-1"><input type="checkbox" checked={l.paid} aria-label={`Payé : ${l.externalName}`} onChange={(e) => run(() => updateLine(l, { paid: e.target.checked }))} /> payé</label>
              <button aria-label={`Retirer ${l.externalName}`} onClick={() => window.confirm(`Retirer ${l.externalName} de ce projet ?`) && run(() => deleteLine(l.id))}><Trash2 size={16} aria-hidden /></button>
            </span>
          </li>
        ))}
      </ul>
      {lines.length > 0 && (
        <p>Total prévu : <strong>{formatEuros(sum.total)}</strong> · Payé : {formatEuros(sum.paid)} · <strong>Reste à payer : {formatEuros(sum.remaining)}</strong>
          {sum.workers > 0 && sum.suppliers > 0 && <span className="text-slate-500"> (intervenants {formatEuros(sum.workers)} · fournisseurs {formatEuros(sum.suppliers)})</span>}</p>
      )}
      {!adding && (
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><Plus size={16} aria-hidden /> Ajouter une personne</button>
      )}
      {adding && <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1 text-xs"><span>Personne</span>
          <select aria-label="Personne à ajouter" className={field + " block"} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">— choisir —</option>
            {directory.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name} ({KIND_LABELS[x.kind]})</option>)}
            <option value={NEW}>+ Nouvelle personne…</option>
          </select></label>
        {pick === NEW && (
          <>
            <label className="space-y-1 text-xs"><span>Nom</span><input aria-label="Nom de la nouvelle personne" className={field + " block"} value={newName} onChange={(e) => setNewName(e.target.value)} /></label>
            <label className="space-y-1 text-xs"><span>Type</span>
              <select aria-label="Type de personne" className={field + " block"} value={newKind} onChange={(e) => setNewKind(e.target.value as ExternalKind)}>
                <option value="worker">Intervenant</option><option value="supplier">Fournisseur</option></select></label>
          </>
        )}
        <label className="space-y-1 text-xs"><span>Mission (facultatif)</span><input aria-label="Mission" className={field + " block w-36"} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex : Électricité" /></label>
        <label className="space-y-1 text-xs"><span>Montant TTC (€)</span><input aria-label="Montant TTC" inputMode="decimal" className={field + " block w-28"} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1 200,00" /></label>
        <button onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white"><Plus size={16} aria-hidden /> Ajouter</button>
        <button onClick={() => { setAdding(false); setError(null); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700">Annuler</button>
      </div>}
    </section>
  );
}
