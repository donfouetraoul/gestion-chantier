"use client";
import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  FREQUENCY_LABELS, PAYMENT_LABELS, buildSchedule, emptyContractFinance, validateContract, validateContractFinance,
  type Contract, type ContractData, type ContractFinance, type Frequency, type PaymentMode,
} from "@/lib/contracts";
import { formatAddress, type Client } from "@/lib/clients";
import { parseAmountCents } from "@/lib/money";
import { centsToInput } from "@/lib/users";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";
export interface Technician { uid: string; displayName: string }
interface Row { dueDate: string; amount: string; paidAt: string }

/** Création / modification d'un contrat. Les tarifs ne sont visibles et modifiables que par l'administrateur. */
export function ContractForm({ contract, finance, clients, technicians, isAdmin, onSave, onClose }: {
  contract: Contract | null; finance: ContractFinance | null; clients: Client[]; technicians: Technician[]; isAdmin: boolean;
  onSave: (d: ContractData, f: ContractFinance | null) => Promise<void>; onClose: () => void;
}) {
  const editing = contract !== null;
  const [d, setD] = useState<ContractData>(contract ?? { clientId: "", clientName: "", address: "", equipment: "", technicianId: "", technicianName: "", frequency: "annual", firstDate: "", notes: "" });
  const initialFin = finance ?? emptyContractFinance();
  const locked = initialFin.schedule.some((s) => s.paidAt); // échéance déjà encaissée : tarifs figés
  const [price, setPrice] = useState(initialFin.annualPrice ? centsToInput(initialFin.annualPrice) : "");
  const [mode, setMode] = useState<PaymentMode>(initialFin.paymentMode);
  const [rows, setRows] = useState<Row[]>(initialFin.paymentMode === "schedule" ? initialFin.schedule.map((s) => ({ dueDate: s.dueDate, amount: centsToInput(s.amount), paidAt: s.paidAt })) : []);
  const [errors, setErrors] = useState<ReturnType<typeof validateContract>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ContractData>(k: K, v: ContractData[K]) => setD((p) => ({ ...p, [k]: v }));

  function pickClient(id: string) {
    const c = clients.find((x) => x.id === id);
    setD((p) => ({ ...p, clientId: id, clientName: c?.name ?? "", address: p.address || (c ? formatAddress(c) : "") }));
  }
  function pickTech(id: string) {
    setD((p) => ({ ...p, technicianId: id, technicianName: technicians.find((t) => t.uid === id)?.displayName ?? "" }));
  }

  function buildFinance(): ContractFinance | null | "error" {
    if (!isAdmin) return null;
    if (locked) return initialFin;
    const cents = price.trim() === "" ? 0 : parseAmountCents(price);
    if (cents === null) { setError("Prix annuel invalide (exemple : 480,00)."); return "error"; }
    let custom: { dueDate: string; amount: number; paidAt: string }[] = [];
    if (mode === "schedule") {
      for (const r of rows) {
        const a = parseAmountCents(r.amount);
        if (a === null) { setError("Montant d'échéance invalide."); return "error"; }
        custom.push({ dueDate: r.dueDate, amount: a, paidAt: "" });
      }
    }
    const f: ContractFinance = { annualPrice: cents, paymentMode: mode, schedule: cents > 0 || custom.length ? buildSchedule(cents, mode, editing ? (contract?.firstDate ?? "") : d.firstDate, custom) : [] };
    const err = validateContractFinance(f);
    if (err) { setError(err); return "error"; }
    return f;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const errs = validateContract(editing ? { ...d, firstDate: contract?.firstDate ?? d.firstDate } : d);
    setErrors(errs);
    const f = buildFinance();
    if (Object.keys(errs).length || f === "error") return;
    setBusy(true);
    try { await onSave(d, f); onClose(); } catch { setError("Enregistrement refusé ou impossible."); setBusy(false); }
  }

  const err = (k: keyof typeof errors) => errors[k] && <span role="alert" className="text-sm text-red-600 dark:text-red-400">{errors[k]}</span>;

  return (
    <Modal title={editing ? "Modifier le contrat" : "Nouveau contrat d'entretien"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1 text-sm"><span>Client</span>
          <select className={input} value={d.clientId} onChange={(e) => pickClient(e.target.value)}>
            <option value="">— choisir —</option>
            {clients.filter((c) => !c.archived || c.id === d.clientId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>{err("clientId")}</label>
        <label className="block space-y-1 text-sm"><span>Équipement</span>
          <input className={input} value={d.equipment} maxLength={120} onChange={(e) => set("equipment", e.target.value)} placeholder="ex : Chaudière gaz, climatisation…" />{err("equipment")}</label>
        <label className="block space-y-1 text-sm"><span>Adresse d'intervention</span>
          <input className={input} value={d.address} maxLength={200} onChange={(e) => set("address", e.target.value)} />{err("address")}</label>
        <label className="block space-y-1 text-sm"><span>Technicien</span>
          <select className={input} value={d.technicianId} onChange={(e) => pickTech(e.target.value)}>
            <option value="">— non affecté —</option>
            {technicians.map((t) => <option key={t.uid} value={t.uid}>{t.displayName}</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-sm"><span>Fréquence</span>
            <select className={input} value={d.frequency} onChange={(e) => set("frequency", e.target.value as Frequency)}>
              {(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((f) => <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>)}
            </select></label>
          {!editing && (
            <label className="space-y-1 text-sm"><span>1re intervention</span>
              <input type="date" className={input} value={d.firstDate} onChange={(e) => set("firstDate", e.target.value)} />{err("firstDate")}</label>
          )}
        </div>
        {isAdmin && (
          <fieldset className="space-y-2 rounded-xl border border-violet-300 p-3 dark:border-violet-800">
            <legend className="px-1 text-sm font-medium">Tarifs (administrateur)</legend>
            {locked && <p className="text-sm text-slate-500">Des échéances sont déjà encaissées : les tarifs ne sont plus modifiables.</p>}
            <label className="block space-y-1 text-sm"><span>Prix annuel TTC (€)</span>
              <input aria-label="Prix annuel TTC" inputMode="decimal" disabled={locked} className={input} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="480,00" /></label>
            <label className="block space-y-1 text-sm"><span>Mode de paiement</span>
              <select aria-label="Mode de paiement" disabled={locked} className={input} value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
                {(Object.keys(PAYMENT_LABELS) as PaymentMode[]).map((m) => <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>)}
              </select></label>
            {mode === "schedule" && !locked && (
              <div className="space-y-2">
                {rows.map((r, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <input type="date" aria-label={`Date de l'échéance ${i + 1}`} className={input} value={r.dueDate} onChange={(e) => setRows((rs) => rs.map((x, k) => (k === i ? { ...x, dueDate: e.target.value } : x)))} />
                    <input aria-label={`Montant de l'échéance ${i + 1}`} inputMode="decimal" className={input + " w-28"} value={r.amount} onChange={(e) => setRows((rs) => rs.map((x, k) => (k === i ? { ...x, amount: e.target.value } : x)))} placeholder="120,00" />
                    <button type="button" aria-label={`Retirer l'échéance ${i + 1}`} onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))} className="p-2"><Trash2 size={16} aria-hidden /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setRows((rs) => [...rs, { dueDate: "", amount: "", paidAt: "" }])}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm"><Plus size={16} aria-hidden /> Ajouter une échéance</button>
              </div>
            )}
          </fieldset>
        )}
        <label className="block space-y-1 text-sm"><span>Notes</span>
          <textarea className={input} rows={3} value={d.notes} onChange={(e) => set("notes", e.target.value)} />{err("notes")}</label>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Enregistrer</button>
      </form>
    </Modal>
  );
}
