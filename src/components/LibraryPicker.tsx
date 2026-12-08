"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { LIBRARY, averageMinutes, getCategory } from "@/lib/library";
import { emptyDraft, formatMinutes, type TaskDraft } from "@/lib/tasks";

/** Choix de tâches prédéfinies par métier ; ajoute plusieurs tâches d'un coup à la pièce. */
export function LibraryPicker({ roomLabel, onAdd, onClose }: { roomLabel: string; onAdd: (drafts: TaskDraft[]) => Promise<void>; onClose: () => void }) {
  const [catId, setCatId] = useState(LIBRARY[0].id);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cat = getCategory(catId)!;

  const toggle = (name: string) => setPicked((s) => { const n = new Set(s); n.has(name) ? n.delete(name) : n.add(name); return n; });

  async function add() {
    const drafts = cat.tasks.filter((t) => picked.has(t.name)).map<TaskDraft>((t) => ({ ...emptyDraft(), name: t.name, categoryId: cat.id, estimatedMinutes: t.minutes }));
    if (drafts.length === 0) return setError("Cochez au moins une tâche.");
    setBusy(true);
    try { await onAdd(drafts); onClose(); } catch { setError("Ajout refusé ou impossible."); setBusy(false); }
  }

  return (
    <Modal title={`Bibliothèque — ${roomLabel}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <label className="block space-y-1"><span>Métier</span>
          <select aria-label="Métier" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value={catId} onChange={(e) => { setCatId(e.target.value); setPicked(new Set()); }}>
            {LIBRARY.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select></label>
        <p className="text-slate-500">Temps moyen d'une tâche : {formatMinutes(averageMinutes(cat))}</p>
        <ul className="space-y-1">
          {cat.tasks.map((t) => (
            <li key={t.name}><label className="flex items-center gap-2"><input type="checkbox" checked={picked.has(t.name)} onChange={() => toggle(t.name)} /> {t.name} <span className="text-slate-500">({formatMinutes(t.minutes)})</span></label></li>
          ))}
        </ul>
        <div><p className="font-medium">Matériaux courants</p><p className="text-slate-500">{cat.materials.join(" · ")}</p></div>
        {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} onClick={add} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Ajouter à la pièce</button>
      </div>
    </Modal>
  );
}
