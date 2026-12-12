"use client";
import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Amount } from "@/components/ui/Amount";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Modal } from "@/components/ui/Modal";
import { EquipmentForm } from "@/components/quotes/EquipmentForm";
import { CATEGORIES, filterEquipment, type Equipment } from "@/lib/catalog";
import { createEquipment, deleteEquipment, seedEquipment, setEquipmentArchived, updateEquipment, watchEquipment } from "@/lib/catalogDb";
import { dbErrorMessage } from "@/lib/dbErrors";
import { formatEuros } from "@/lib/users";

export function CatalogTab({ uid }: { uid: string }) {
  const [items, setItems] = useState<Equipment[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Equipment | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => watchEquipment(setItems, (e) => setError(dbErrorMessage(e, "Lecture du catalogue"))), []);
  const shown = useMemo(() => filterEquipment(items ?? [], { query, category, showArchived }), [items, query, category, showArchived]);

  async function run(action: () => Promise<void>) {
    setError(null);
    try { await action(); } catch (e) { setError(dbErrorMessage(e)); }
  }

  async function seed() {
    setError(null); setNotice(null);
    try {
      const n = await seedEquipment(uid, items ?? []);
      setNotice(n === 0 ? "La liste de départ est déjà entièrement au catalogue." : `${n} équipement${n > 1 ? "s" : ""} ajouté${n > 1 ? "s" : ""} (prix à saisir).`);
    } catch (e) { setError(dbErrorMessage(e, "Ajout de la liste")); }
  }

  const groups = useMemo(() => {
    const m = new Map<string, Equipment[]>();
    for (const i of shown) m.set(i.category, [...(m.get(i.category) ?? []), i]);
    return [...m.entries()];
  }, [shown]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Les équipements proposés dans les devis. Prix unitaires TTC.</p>
        <button onClick={() => setEditing("new")} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">
          <Plus size={16} aria-hidden /> Ajouter un équipement
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-48 flex-1">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input aria-label="Rechercher un équipement" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, marque, référence…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <select aria-label="Catégorie" value={category} onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900">
          <option value="">Toutes les catégories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Afficher les archivés</label>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}

      {items && items.length > 0 && (
        <div className="text-right">
          <button onClick={seed} className="text-sm text-brand-700 underline dark:text-orange-400">Ajouter la liste de départ et les prestations de Djince (sans doublon)</button>
        </div>
      )}

      {items && items.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm dark:border-slate-700">
          <p className="text-slate-500">Le catalogue est vide.</p>
          <button onClick={seed} className="rounded-lg border border-brand-600 px-4 py-2 font-medium text-brand-700 dark:text-orange-400">
            Ajouter une liste de départ
          </button>
          <p className="text-xs text-slate-500">Environ 250 équipements et prestations de Djince (électricité, câbles, éclairage, plomberie, chauffage et climatisation, ventilation, sécurité, divers). Les prestations de Djince ont leurs prix ; les équipements sont à 0 (à renseigner).</p>
        </div>
      )}

      {groups.map(([cat, list]) => (
        <section key={cat} aria-label={cat} className="space-y-1.5">
          <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300">{cat}</h2>
          {list.map((i) => (
            <div key={i.id} className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 ${i.archived ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{i.name}{i.archived && <span className="ml-2 rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">archivé</span>}</p>
                <p className="truncate text-xs text-slate-500">{[i.brand, i.reference].filter(Boolean).join(" · ") || "—"}</p>
              </div>
              <div className="shrink-0 text-right text-sm">
                {i.priceCents === 0 ? <span className="text-amber-700 dark:text-amber-400">Prix à saisir</span> : <Amount className="font-medium">{formatEuros(i.priceCents)}</Amount>}
                <p className="text-xs text-slate-500">/ {i.unit}</p>
              </div>
              <KebabMenu label={`Actions pour ${i.name}`} actions={[
                { label: "Modifier / prix", icon: <Pencil size={16} />, onSelect: () => setEditing(i) },
                i.archived
                  ? { label: "Désarchiver", icon: <ArchiveRestore size={16} />, onSelect: () => run(() => setEquipmentArchived(i.id, false)) }
                  : { label: "Archiver", icon: <Archive size={16} />, onSelect: () => run(() => setEquipmentArchived(i.id, true)) },
                { label: "Supprimer", icon: <Trash2 size={16} />, danger: true,
                  onSelect: () => { if (window.confirm(`Supprimer « ${i.name} » du catalogue ? Les devis existants ne changent pas.`)) run(() => deleteEquipment(i.id)); } },
              ]} />
            </div>
          ))}
        </section>
      ))}
      {items && items.length > 0 && shown.length === 0 && <p className="text-center text-sm text-slate-500">Aucun résultat.</p>}

      {editing && (
        <Modal title={editing === "new" ? "Nouvel équipement" : "Modifier l'équipement"} onClose={() => setEditing(null)}>
          <EquipmentForm
            initial={editing === "new" ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (d) => {
              if (editing === "new") await createEquipment(d, uid); else await updateEquipment(editing.id, d);
              setEditing(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
