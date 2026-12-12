"use client";
import { useState, type FormEvent } from "react";
import { CATEGORIES, UNITS, emptyEquipment, validateEquipment, type EquipmentData, type EquipmentErrors } from "@/lib/catalog";
import { parseAmountCents } from "@/lib/money";
import { centsToInput } from "@/lib/users";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

export function EquipmentForm({ initial, onSubmit, onCancel }: {
  initial?: EquipmentData; onSubmit: (d: EquipmentData) => Promise<void>; onCancel: () => void;
}) {
  const [d, setD] = useState<EquipmentData>(initial ?? emptyEquipment());
  const [price, setPrice] = useState(initial && initial.priceCents ? centsToInput(initial.priceCents) : "");
  const [errors, setErrors] = useState<EquipmentErrors>({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const set = <K extends keyof EquipmentData>(k: K, v: EquipmentData[K]) => setD((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFail(false);
    const cents = price.trim() === "" ? 0 : parseAmountCents(price);
    const errs = validateEquipment({ ...d, priceCents: cents ?? -1 });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await onSubmit({ ...d, priceCents: cents ?? 0 }); } catch { setFail(true); setBusy(false); }
  }

  const err = (k: keyof EquipmentData) => errors[k] && <span role="alert" className="text-red-600 dark:text-red-400">{errors[k]}</span>;
  const categories = CATEGORIES.includes(d.category as never) ? [...CATEGORIES] : [...CATEGORIES, d.category];

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <label className="block space-y-1 text-sm"><span>Nom *</span>
        <input className={input} value={d.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} placeholder="Ex. Prise 2P+T, Câble 2,5 mm²…" />{err("name")}</label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm"><span>Catégorie</span>
          <select className={input} value={d.category} onChange={(e) => set("category", e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block space-y-1 text-sm"><span>Unité</span>
          <select className={input} value={d.unit} onChange={(e) => set("unit", e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>{err("unit")}</label>
      </div>
      <label className="block space-y-1 text-sm"><span>Description (affichée sur le devis après le nom)</span>
        <textarea className={input} rows={3} value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="Ex. : fourniture et pose d'une prise de courant 16A…" />{err("description")}</label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm"><span>Marque</span><input className={input} value={d.brand} onChange={(e) => set("brand", e.target.value)} placeholder="Legrand, Thermor…" />{err("brand")}</label>
        <label className="block space-y-1 text-sm"><span>Référence</span><input className={input} value={d.reference} onChange={(e) => set("reference", e.target.value)} />{err("reference")}</label>
      </div>
      <label className="block space-y-1 text-sm"><span>Prix unitaire TTC (€)</span>
        <input className={input} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" aria-invalid={!!errors.priceCents} />{err("priceCents")}</label>
      {fail && <p role="alert" className="text-sm text-red-600 dark:text-red-400">Enregistrement impossible. Réessayez.</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm">Annuler</button>
        <button type="submit" disabled={busy} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">Enregistrer</button>
      </div>
    </form>
  );
}
