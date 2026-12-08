"use client";
import { useState } from "react";
import type { Role } from "@/types/user";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { TaskExtras } from "@/components/TaskExtras";
import { categoryLabel } from "@/lib/library";
import { todayIso } from "@/lib/projects";
import { setActualMinutes, setTaskStatus } from "@/lib/tasksDb";
import {
  PRIORITY_LABELS, TASK_STATUSES, TASK_STATUS_LABELS, TASK_STATUS_STYLES, canChangeStatus, formatMinutes, isTaskLate, parseDuration, type Task, type TaskStatus,
} from "@/lib/tasks";

export interface Me { uid: string; role: Role; displayName: string }

/** Une tâche (accordéon) : statut, temps réel, commentaires, photos. Le staff dispose en plus du menu ⋮. */
export function TaskItem({ task, me, nameOf, showRoom, onEdit, onDuplicate, onDelete }: {
  task: Task; me: Me; nameOf: (uid: string) => string; showRoom?: boolean;
  onEdit?: () => void; onDuplicate?: () => void; onDelete?: () => void;
}) {
  const [reasonFor, setReasonFor] = useState(false);
  const [reason, setReason] = useState("");
  const [actual, setActual] = useState(task.actualMinutes ? formatMinutes(task.actualMinutes).replace(" h ", "h") : "");
  const [error, setError] = useState<string | null>(null);
  const isStaff = me.role !== "worker";
  const mayChange = canChangeStatus(me.role, me.uid, task);
  const late = isTaskLate(task, todayIso());

  async function run(a: () => Promise<void>) {
    setError(null);
    try { await a(); } catch { setError("Action refusée ou impossible."); }
  }

  function choose(s: TaskStatus) {
    if (s === task.status) return;
    if (s === "blocked") return setReasonFor(true);
    setReasonFor(false);
    run(() => setTaskStatus(task, s));
  }

  async function saveActual() {
    const m = parseDuration(actual);
    if (m === null) return setError("Temps invalide (ex : 2h30, 90min, 1,5).");
    await run(() => setActualMinutes(task.id, m));
  }

  const menu = isStaff && onEdit ? (
    <KebabMenu label={`Actions pour ${task.name}`} actions={[
      { label: "Modifier", icon: <Pencil size={16} />, onSelect: onEdit },
      ...(onDuplicate ? [{ label: "Dupliquer", icon: <Copy size={16} />, onSelect: onDuplicate }] : []),
      ...(onDelete ? [{ label: "Supprimer", icon: <Trash2 size={16} />, danger: true, onSelect: () => { if (window.confirm(`Supprimer « ${task.name} » ?`)) onDelete(); } }] : []),
    ]} />
  ) : undefined;

  return (
    <Accordion
      title={<span className="flex flex-wrap items-center gap-2">{task.name}
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TASK_STATUS_STYLES[task.status]}`}>{TASK_STATUS_LABELS[task.status]}</span>
        {late && <span className="rounded bg-red-100 px-1.5 text-xs text-red-900 dark:bg-red-900 dark:text-red-100">en retard</span>}</span>}
      subtitle={[showRoom ? task.roomLabel : "", task.dueDate, task.priority !== "normal" ? PRIORITY_LABELS[task.priority] : ""].filter(Boolean).join(" · ") || undefined}
      actions={menu}
    >
      <div className="space-y-3 text-sm">
        {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
        <p className="text-slate-500">
          {task.categoryId && `${categoryLabel(task.categoryId)} · `}Estimé : {formatMinutes(task.estimatedMinutes)} · Réel : {formatMinutes(task.actualMinutes)}
          {[...task.assigneeIds, ...(task.externalIds ?? [])].length > 0 && ` · ${[...task.assigneeIds, ...(task.externalIds ?? [])].map(nameOf).join(", ")}`}
        </p>
        {task.status === "blocked" && task.blockedReason && <p className="text-red-600 dark:text-red-400">Motif : {task.blockedReason}</p>}
        {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
        {mayChange && (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Statut de la tâche">
              {TASK_STATUSES.map((s) => (
                <button key={s} aria-pressed={task.status === s} onClick={() => choose(s)}
                  className={`rounded-full border px-3 py-1 ${task.status === s ? "border-brand-600 bg-brand-600/10 font-medium" : "border-slate-300 dark:border-slate-700"}`}>{TASK_STATUS_LABELS[s]}</button>
              ))}
            </div>
            {reasonFor && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!reason.trim()) return setError("Indiquez le motif du blocage."); setReasonFor(false); run(() => setTaskStatus(task, "blocked", reason)); }}>
                <input aria-label="Motif du blocage" className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Pourquoi est-elle bloquée ?" />
                <button className="rounded-lg bg-brand-600 px-3 py-2 text-white">Valider</button>
              </form>
            )}
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2"><span>Temps réel</span>
                <input aria-label="Temps réel" className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900" value={actual} onChange={(e) => setActual(e.target.value)} placeholder="2h30" /></label>
              <button onClick={saveActual} className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700">Enregistrer</button>
            </div>
          </>
        )}
        <TaskExtras taskId={task.id} uid={me.uid} displayName={me.displayName} isStaff={isStaff} />
      </div>
    </Accordion>
  );
}
