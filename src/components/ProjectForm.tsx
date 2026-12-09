"use client";
import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import type { Client } from "@/lib/clients";
import { centsToInput } from "@/lib/users";
import { parseAmountCents } from "@/lib/money";
import {
  emptyFinance, validateFinance, validateProject, type ProjectData, type ProjectErrors, type ProjectFinance,
} from "@/lib/projects";
import type { UserProfile } from "@/types/user";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

interface Row { dueDate: string; amount: string; paid: boolean }

export function ProjectForm({ initial, initialFinance, clients, users, isAdmin, onSubmit, onCancel }: {
  initial: ProjectData;
  initialFinance?: ProjectFinance;
  clients: Client[];
  users: UserProfile[];
  isAdmin: boolean;
  onSubmit: (d: ProjectData, finance: ProjectFinance | null) => Promise<void>;
  onCancel: () => void;
}) {
  const [d, setD] = useState<ProjectData>(initial);
  const f0 = initialFinance ?? emptyFinance();
  const [billed, setBilled] = useState(f0.billedAmount ? centsToInput(f0.billedAmount) : "");
  const [material, setMaterial] = useState(f0.materialAmount ? centsToInput(f0.materialAmount) : "");
  const [deposit, setDeposit] = useState(f0.depositAmount ? centsToInput(f0.depositAmount) : "");
  const [rows, setRows] = useState<Row[]>(f0.installments.map((i) => ({ dueDate: i.dueDate, amount: centsToInput(i.amount), paid: i.paid })));
  const [errors, setErrors] = useState<ProjectErrors>({});
  const [financeError, setFinanceError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const set = <K extends keyof ProjectData>(k: K, v: ProjectData[K]) => setD((p) => ({ ...p, [k]: v }));

  function pickClient(id: string) {
    const c = clients.find((x) => x.id === id);
    // Adresse du chantier pré-remplie avec celle du client (modifiable ensuite).
    setD((p) => ({
      ...p, clientId: id, clientName: c?.name ?? "",
      ...(c && !p.street && !p.city ? { street: c.street, zip: c.zip, city: c.city } : {}),
    }));
  }

  const toggleMember = (uid: string) =>
    set("memberIds", d.memberIds.includes(uid) ? d.memberIds.filter((x) => x !== uid) : [...d.memberIds, uid]);

  function buildFinance(): ProjectFinance | null | "error" {
    if (!isAdmin) return null;
    const money = (s: string) => (s.trim() === "" ? 0 : parseAmountCents(s));
    const b = money(billed), dep = money(deposit), mat = d.materialIncluded ? money(material) : 0;
    const inst = rows.map((r) => ({ dueDate: r.dueDate, amount: parseAmountCents(r.amount), paid: r.paid }));
    if (b === null || dep === null || mat === null || inst.some((i) => i.amount === null)) {
      setFinanceError("Montant invalide (exemple : 12 500,50).");
      return "error";
    }
    const finance: ProjectFinance = { billedAmount: b, depositAmount: dep, materialAmount: mat, installments: inst as ProjectFinance["installments"] };
    const err = validateFinance(finance);
    setFinanceError(err);
    return err ? "error" : finance;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFail(false);
    const errs = validateProject(d);
    setErrors(errs);
    const finance = buildFinance();
    if (Object.keys(errs).length || finance === "error") return;
    setBusy(true);
    try {
      await onSubmit(d, finance);
    } catch {
      setFail(true);
      setBusy(false);
    }
  }

  const err = (k: keyof ProjectErrors) => errors[k] && <span role="alert" className="text-sm text-red-600 dark:text-red-400">{errors[k]}</span>;
  const assignable = users.filter((u) => u.active && u.role !== "superadmin").sort((a, b) => a.displayName.localeCompare(b.displayName, "fr"));

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <label className="block space-y-1 text-sm"><span>Nom du projet *</span>
        <input className={input} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="ex : Rénovation maison Dupont" />{err("name")}</label>
      <label className="block space-y-1 text-sm"><span>Client *</span>
        <select className={input} value={d.clientId} onChange={(e) => pickClient(e.target.value)}>
          <option value="">— Choisir —</option>
          {clients.filter((c) => !c.archived || c.id === d.clientId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>{err("clientId")}</label>
      <label className="block space-y-1 text-sm"><span>Adresse du chantier</span>
        <input className={input} value={d.street} onChange={(e) => set("street", e.target.value)} /></label>
      <div className="grid grid-cols-3 gap-3">
        <label className="space-y-1 text-sm"><span>Code postal</span><input className={input} value={d.zip} onChange={(e) => set("zip", e.target.value)} /></label>
        <label className="col-span-2 space-y-1 text-sm"><span>Ville</span><input className={input} value={d.city} onChange={(e) => set("city", e.target.value)} /></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm"><span>Début</span><input type="date" className={input} value={d.startDate} onChange={(e) => set("startDate", e.target.value)} />{err("startDate")}</label>
        <label className="space-y-1 text-sm"><span>Fin prévue</span><input type="date" className={input} value={d.plannedEndDate} onChange={(e) => set("plannedEndDate", e.target.value)} />{err("plannedEndDate")}</label>
        <label className="space-y-1 text-sm"><span>Fin réelle</span><input type="date" className={input} value={d.actualEndDate} onChange={(e) => set("actualEndDate", e.target.value)} />{err("actualEndDate")}</label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={d.materialIncluded} onChange={(e) => set("materialIncluded", e.target.checked)} />
        Matériel inclus dans le prix
      </label>

      <fieldset className="space-y-1">
        <legend className="text-sm">Équipe affectée</legend>
        {assignable.length === 0 && <p className="text-sm text-slate-500">Aucun utilisateur actif.</p>}
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
          {assignable.map((u) => (
            <label key={u.uid} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={d.memberIds.includes(u.uid)} onChange={() => toggleMember(u.uid)} />
              {u.displayName} <span className="text-slate-500">({ROLE_LABELS[u.role]})</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-1 text-sm"><span>Notes</span>
        <textarea className={input} rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} />{err("notes")}</label>

      {isAdmin && (
        <fieldset className="space-y-3 rounded-xl border border-violet-300 p-3 dark:border-violet-800">
          <legend className="px-1 text-sm font-medium">Finances (visibles par l'administrateur seul)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span>Montant facturé TTC (€)</span>
              <input className={input} inputMode="decimal" value={billed} onChange={(e) => setBilled(e.target.value)} placeholder="ex : 12 500,00" /></label>
            <label className="space-y-1 text-sm"><span>Acompte reçu (€)</span>
              <input className={input} inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></label>
            {d.materialIncluded && (
              <label className="space-y-1 text-sm sm:col-span-2"><span>Dont matériel fourni, TTC (€) — exclu du calcul des 2 %</span>
                <input className={input} inputMode="decimal" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="ex : 3 000,00" /></label>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm">Échéances</p>
            {rows.map((r, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <input aria-label={`Date de l'échéance ${i + 1}`} type="date" className={input + " w-auto"} value={r.dueDate}
                  onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, dueDate: e.target.value } : x)))} />
                <input aria-label={`Montant de l'échéance ${i + 1}`} inputMode="decimal" className={input + " w-32"} value={r.amount} placeholder="€"
                  onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} />
                <label className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={r.paid} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, paid: e.target.checked } : x)))} /> payée
                </label>
                <button type="button" aria-label={`Supprimer l'échéance ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border text-slate-500"><Trash2 size={16} aria-hidden /></button>
              </div>
            ))}
            <button type="button" onClick={() => setRows([...rows, { dueDate: "", amount: "", paid: false }])}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm"><Plus size={16} aria-hidden /> Ajouter une échéance</button>
          </div>
          {financeError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{financeError}</p>}
        </fieldset>
      )}

      {fail && <p role="alert" className="text-sm text-red-600 dark:text-red-400">Enregistrement impossible. Réessayez.</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm">Annuler</button>
        <button type="submit" disabled={busy} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">Enregistrer</button>
      </div>
    </form>
  );
}
