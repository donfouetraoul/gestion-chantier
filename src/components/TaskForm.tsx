"use client";
import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { LIBRARY } from "@/lib/library";
import { PRIORITIES, PRIORITY_LABELS, formatMinutes, parseDuration, validateTaskDraft, type Task, type TaskDraft, type TaskPriority } from "@/lib/tasks";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

export interface Assignable { uid: string; displayName: string }

export function draftFromTask(t: Task): TaskDraft {
  return { name: t.name, description: t.description, categoryId: t.categoryId, priority: t.priority, assigneeIds: t.assigneeIds, externalIds: t.externalIds, estimatedMinutes: t.estimatedMinutes, dueDate: t.dueDate };
}

/** Création / modification d'une tâche (staff). Les intervenants proposés sont ceux affectés au projet. */
export function TaskForm({ title, initial, assignable, externals = [], onSave, onClose }: {
  title: string; initial: TaskDraft; assignable: Assignable[]; externals?: { id: string; name: string }[]; onSave: (d: TaskDraft) => Promise<void>; onClose: () => void;
}) {
  const [d, setD] = useState<TaskDraft>(initial);
  const [duration, setDuration] = useState(initial.estimatedMinutes ? formatMinutes(initial.estimatedMinutes).replace(" h ", "h") : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const minutes = parseDuration(duration.replace("min", "").trim() === duration.trim() ? duration : duration);
    if (minutes === null) return setError("Temps estimé invalide (ex : 2h30, 90min, 1,5).");
    const draft = { ...d, estimatedMinutes: minutes };
    const err = validateTaskDraft(draft);
    if (err) return setError(err);
    setBusy(true);
    try { await onSave(draft); onClose(); } catch { setError("Enregistrement refusé ou impossible."); setBusy(false); }
  }

  const toggleExt = (id: string) => setD((x) => ({ ...x, externalIds: x.externalIds.includes(id) ? x.externalIds.filter((i) => i !== id) : [...x.externalIds, id] }));
  const toggle = (uid: string) => setD((x) => ({ ...x, assigneeIds: x.assigneeIds.includes(uid) ? x.assigneeIds.filter((i) => i !== uid) : [...x.assigneeIds, uid] }));

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1 text-sm"><span>Nom de la tâche</span>
          <input className={field} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={140} /></label>
        <label className="block space-y-1 text-sm"><span>Description</span>
          <textarea className={field} rows={3} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-sm"><span>Catégorie métier</span>
            <select className={field} value={d.categoryId} onChange={(e) => setD({ ...d, categoryId: e.target.value })}>
              <option value="">—</option>
              {LIBRARY.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select></label>
          <label className="space-y-1 text-sm"><span>Priorité</span>
            <select className={field} value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value as TaskPriority })}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </select></label>
          <label className="space-y-1 text-sm"><span>Temps estimé</span>
            <input className={field} value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="ex : 2h30" /></label>
          <label className="space-y-1 text-sm"><span>Date prévue</span>
            <input type="date" className={field} value={d.dueDate} onChange={(e) => setD({ ...d, dueDate: e.target.value })} /></label>
        </div>
        <fieldset className="space-y-1 text-sm"><legend>Intervenants</legend>
          {assignable.length === 0 && <p className="text-slate-500">Affectez d'abord des personnes au projet.</p>}
          {assignable.map((u) => (
            <label key={u.uid} className="flex items-center gap-2"><input type="checkbox" checked={d.assigneeIds.includes(u.uid)} onChange={() => toggle(u.uid)} /> {u.displayName}</label>
          ))}
        </fieldset>
        {externals.length > 0 && (
          <fieldset className="space-y-1 text-sm"><legend>Intervenants externes (sans accès à l'application)</legend>
            {externals.map((x) => (
              <label key={x.id} className="flex items-center gap-2"><input type="checkbox" checked={d.externalIds.includes(x.id)} onChange={() => toggleExt(x.id)} /> {x.name}</label>
            ))}
          </fieldset>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60">Enregistrer</button>
      </form>
    </Modal>
  );
}
