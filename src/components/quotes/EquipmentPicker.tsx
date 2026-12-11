"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { Modal } from "@/components/ui/Modal";
import { CATEGORIES, filterEquipment, type Equipment } from "@/lib/catalog";
import { watchEquipment } from "@/lib/catalogDb";
import { dbErrorMessage } from "@/lib/dbErrors";
import { formatEuros } from "@/lib/users";

/**
 * Choix d'équipements du catalogue pour une pièce : filtre par catégorie, recherche, bouton « Terminé » toujours visible
 * en haut, et pastille « ✓ ×n » sur chaque équipement déjà ajouté (n = quantité dans la pièce).
 */
export function EquipmentPicker({ title, counts, onPick, onClose }: {
  title: string; counts: Record<string, number>; onPick: (e: Equipment) => void; onClose: () => void;
}) {
  const [items, setItems] = useState<Equipment[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => watchEquipment(setItems, (e) => setError(dbErrorMessage(e, "Lecture du catalogue"))), []);

  const shown = useMemo(() => filterEquipment(items ?? [], { query, category }), [items, query, category]);
  const categories = useMemo(() => {
    const present = new Set((items ?? []).filter((i) => !i.archived).map((i) => i.category));
    return [...CATEGORIES.filter((c) => present.has(c)), ...[...present].filter((c) => !(CATEGORIES as readonly string[]).includes(c))];
  }, [items]);
  const totalAdded = Object.values(counts).reduce((a, n) => a + n, 0);

  const chip = (value: string, label: string) => (
    <button key={value} type="button" role="radio" aria-checked={category === value} onClick={() => setCategory(value)}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${category === value ? "border-brand-600 bg-brand-600 font-medium text-white" : "border-slate-300 dark:border-slate-700"}`}>
      {label}
    </button>
  );

  return (
    <Modal title={title} onClose={onClose}>
      <div className="sticky -top-4 z-10 -mx-4 space-y-2 bg-white px-4 pb-2 pt-1 shadow-sm dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Rechercher dans le catalogue" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Prise, câble, split…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-base dark:border-slate-700 dark:bg-slate-900" />
          </label>
          <button type="button" onClick={onClose} className="shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">
            Terminé{totalAdded > 0 ? ` (${totalAdded})` : ""}
          </button>
        </div>
        <div role="radiogroup" aria-label="Catégorie" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {chip("", "Toutes")}
          {categories.map((c) => chip(c, c))}
        </div>
      </div>

      {error && <p role="alert" className="my-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {items && items.length === 0 && !error && <p className="my-2 text-sm text-slate-500">Le catalogue est vide. Ajoutez des équipements dans l'onglet « Catalogue ».</p>}
      {items && items.length > 0 && shown.length === 0 && <p className="my-2 text-sm text-slate-500">Aucun équipement ne correspond.</p>}
      <ul className="mt-2 space-y-1.5">
        {shown.map((i) => {
          const n = counts[i.id] ?? 0;
          return (
            <li key={i.id}>
              <button type="button" onClick={() => onPick(i)} aria-label={`${i.name}${i.brand ? ` ${i.brand}` : ""}${n ? `, déjà ajouté ${n} fois` : ""}`}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm active:bg-slate-100 dark:active:bg-slate-800 ${n ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : "border-slate-200 dark:border-slate-700"}`}>
                <span className="min-w-0"><span className="block truncate font-medium">{i.name}</span>
                  <span className="block truncate text-xs text-slate-500">{[i.category, i.brand].filter(Boolean).join(" · ")}</span></span>
                <span className="flex shrink-0 items-center gap-2">
                  {n > 0 && <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white"><Check size={12} aria-hidden /> ×{n}</span>}
                  <Amount>{formatEuros(i.priceCents)} / {i.unit}</Amount>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
