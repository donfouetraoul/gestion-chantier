"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { EquipmentPicker } from "@/components/quotes/EquipmentPicker";
import { MoneyInput, QtyField } from "@/components/quotes/NumberInputs";
import { freeLine, lineFromEquipment, lineTotal, type QuoteLine } from "@/lib/quotes";
import type { RoomPlan } from "@/lib/roomPlan";
import { formatEuros } from "@/lib/users";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base dark:border-slate-700 dark:bg-slate-900";

/**
 * Prestations et équipements d'une pièce : niveau, lignes (catalogue ou libres), main d'œuvre.
 * Utilisé dans la fiche du projet (par pièce) et dans l'éditeur de devis, pour saisir une seule fois.
 */
export function RoomPlanEditor({ label, value, onChange }: { label: string; value: RoomPlan; onChange: (p: RoomPlan) => void }) {
  const [picker, setPicker] = useState(false);
  const patchLine = (i: number, patch: Partial<QuoteLine>) => onChange({ ...value, lines: value.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) });

  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-sm"><span>Niveau / zone (regroupe les pièces sur le devis)</span>
        <input aria-label={`Niveau de ${label || "la pièce"}`} list="zones" className={input} value={value.zone} onChange={(e) => onChange({ ...value, zone: e.target.value })} placeholder="Ex. : Rez de chaussée, Étage (facultatif)" /></label>
      <datalist id="zones">{["Rez de chaussée", "Étage", "Sous-sol", "Combles", "Extérieur"].map((z) => <option key={z} value={z} />)}</datalist>

      {value.lines.length === 0 && <p className="text-sm text-slate-500">Aucune prestation ni équipement dans cette pièce.</p>}
      {value.lines.map((l, i) => (
        <div key={l.id} className="space-y-1.5 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
          <div className="flex items-center gap-2">
            <input aria-label="Désignation" className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" value={l.name} onChange={(e) => patchLine(i, { name: e.target.value })} />
            <button type="button" aria-label={`Retirer ${l.name}`} onClick={() => onChange({ ...value, lines: value.lines.filter((_, k) => k !== i) })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"><Trash2 size={16} aria-hidden /></button>
          </div>
          <textarea aria-label={`Description ${l.name}`} rows={l.description ? 2 : 1} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900" value={l.description ?? ""} onChange={(e) => patchLine(i, { description: e.target.value })} placeholder="Description (facultatif) : fourniture et pose de…" />
          <div className="grid grid-cols-[5rem_1fr_1fr] items-center gap-2 text-sm">
            <QtyField label={`Quantité ${l.name}`} unit={l.unit} value={l.qty} onChange={(n) => patchLine(i, { qty: n })} />
            <MoneyInput label={`Prix unitaire ${l.name} (par ${l.unit})`} value={l.unitCents} onChange={(c) => patchLine(i, { unitCents: c })} />
            <Amount className="text-right font-medium">{formatEuros(lineTotal(l))}</Amount>
          </div>
          <p className="text-xs text-slate-500">{l.unit} · prix par {l.unit}</p>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setPicker(true)} className="inline-flex items-center gap-1 rounded-lg border border-brand-600 px-3 py-2 text-sm font-medium text-brand-700 dark:text-orange-400"><Plus size={16} aria-hidden /> Prestation / équipement du catalogue</button>
        <button type="button" onClick={() => onChange({ ...value, lines: [...value.lines, freeLine()] })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700">Ligne libre</button>
      </div>

      <div className="grid grid-cols-[1fr_8rem] items-center gap-2">
        <input aria-label={`Libellé main d'œuvre ${label}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900" value={value.labourLabel} onChange={(e) => onChange({ ...value, labourLabel: e.target.value })} />
        <MoneyInput label={`Main d'œuvre ${label} (€ TTC)`} value={value.labourCents} onChange={(c) => onChange({ ...value, labourCents: c })} />
      </div>

      {picker && (
        <EquipmentPicker title={`Ajouter à ${label || "la pièce"}`} counts={Object.fromEntries(value.lines.filter((l) => l.equipmentId).map((l) => [l.equipmentId, l.qty]))} onClose={() => setPicker(false)}
          onPick={(e) => {
            const same = value.lines.findIndex((l) => l.equipmentId === e.id);
            onChange(same >= 0 ? { ...value, lines: value.lines.map((l, k) => (k === same ? { ...l, qty: l.qty + 1 } : l)) } : { ...value, lines: [...value.lines, lineFromEquipment(e)] });
          }} />
      )}
    </div>
  );
}
