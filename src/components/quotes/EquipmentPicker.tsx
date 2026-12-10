"use client";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { Modal } from "@/components/ui/Modal";
import { filterEquipment, type Equipment } from "@/lib/catalog";
import { watchEquipment } from "@/lib/catalogDb";
import { dbErrorMessage } from "@/lib/dbErrors";
import { formatEuros } from "@/lib/users";

/** Choix d'un équipement du catalogue pour une pièce. Plusieurs ajouts possibles avant de fermer. */
export function EquipmentPicker({ title, onPick, onClose }: { title: string; onPick: (e: Equipment) => void; onClose: () => void }) {
  const [items, setItems] = useState<Equipment[] | null>(null);
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => watchEquipment(setItems, (e) => setError(dbErrorMessage(e, "Lecture du catalogue"))), []);
  const shown = useMemo(() => filterEquipment(items ?? [], { query }), [items, query]);

  return (
    <Modal title={title} onClose={onClose}>
      <label className="relative mb-3 block">
        <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input aria-label="Rechercher dans le catalogue" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Prise, câble, split…"
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-base dark:border-slate-700 dark:bg-slate-900" />
      </label>
      {error && <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {items && items.length === 0 && !error && <p className="text-sm text-slate-500">Le catalogue est vide. Ajoutez des équipements dans l'onglet « Catalogue ».</p>}
      <ul className="space-y-1.5">
        {shown.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => { onPick(i); setAdded(i.name); }}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <span className="min-w-0"><span className="block truncate font-medium">{i.name}</span>
                <span className="block truncate text-xs text-slate-500">{[i.category, i.brand].filter(Boolean).join(" · ")}</span></span>
              <Amount className="shrink-0">{formatEuros(i.priceCents)} / {i.unit}</Amount>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{added ? `« ${added} » ajouté.` : ""}</p>
        <button type="button" onClick={onClose} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Terminé</button>
      </div>
    </Modal>
  );
}
