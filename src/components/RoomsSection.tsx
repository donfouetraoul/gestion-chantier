"use client";
import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, BookOpen, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { ProjectGuide } from "@/components/ProjectGuide";
import { watchQuotes } from "@/lib/quotesDb";
import type { Quote } from "@/lib/quotes";
import { RoomPlanPanel } from "@/components/RoomPlanPanel";
import { LibraryPicker } from "@/components/LibraryPicker";
import { TaskForm, draftFromTask, type Assignable } from "@/components/TaskForm";
import { TaskItem, type Me } from "@/components/TaskItem";
import type { Project } from "@/lib/projects";
import { createTasks, deleteTask, syncRoomLabel, updateTask, watchProjectTasks } from "@/lib/tasksDb";
import { emptyDraft, type Task, type TaskDraft } from "@/lib/tasks";
import {
  ROOM_STATUS_LABELS, ROOM_STATUS_STYLES, ROOM_TYPES, nextRoomLabels, roomLabelsFor, typeLabel, type Room, type RoomStatus,
} from "@/lib/rooms";
import { planTotal, type ProjectPlan } from "@/lib/roomPlan";
import { watchProjectPlan } from "@/lib/roomPlanDb";
import { formatEuros } from "@/lib/users";
import { addRooms, deleteRoom, duplicateRoom, setRoomArchived, updateRoom, watchRooms } from "@/lib/roomsDb";

const field = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900";

function Bar({ value }: { value: number }) {
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div className="h-full bg-brand-600" style={{ width: `${value}%` }} />
    </div>
  );
}

/** Pièces d'un projet : ajout (plusieurs du même type), statut, avancement. Monté seulement quand la fiche est dépliée. */
export function RoomsSection({ project, canEdit, canPlan = false, uid, me, users = [], externals = [] }: {
  project: Project; canEdit: boolean; canPlan?: boolean; uid: string; me?: Me; users?: { uid: string; displayName: string }[]; externals?: { id: string; name: string }[];
}) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [plan, setPlan] = useState<ProjectPlan>({});
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [tab, setTab] = useState<Record<string, "tasks" | "quote">>({});
  const [taskForm, setTaskForm] = useState<{ room: Room; task: Task | null; initial?: TaskDraft } | null>(null);
  const [library, setLibrary] = useState<Room | null>(null);
  const who: Me = me ?? { uid, role: canEdit ? "manager" : "worker", displayName: "" };
  const assignable: Assignable[] = project.memberIds.map((id) => ({ uid: id, displayName: users.find((u) => u.uid === id)?.displayName ?? "Intervenant" }));
  const nameOf = (id: string) => users.find((u) => u.uid === id)?.displayName ?? externals.find((x) => x.id === id)?.name ?? "Intervenant";
  const [type, setType] = useState("living");
  const [qty, setQty] = useState(1);
  const [custom, setCustom] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => watchRooms(project.id, setRooms), [project.id]);
  useEffect(() => watchProjectTasks(project.id, setTasks), [project.id]);
  useEffect(() => (canPlan ? watchProjectPlan(project.id, setPlan, () => undefined) : undefined), [project.id, canPlan]);
  useEffect(() => (canPlan ? watchQuotes(setQuotes, () => undefined) : undefined), [canPlan]);

  async function run(action: () => Promise<void>): Promise<boolean> {
    setError(null);
    try { await action(); return true; } catch { setError("Action refusée ou impossible."); return false; }
  }

  async function add() {
    if (type === "other") {
      const label = custom.trim();
      if (!label) return setError("Saisissez un nom de pièce.");
      if (rooms.some((r) => r.label.trim().toLowerCase() === label.toLowerCase())) return setError("Une pièce porte déjà ce nom.");
      if (await run(() => addRooms(project, rooms, "other", [label], uid))) { setCustom(""); setAdding(false); }
      return;
    }
    const labels = roomLabelsFor(typeLabel(type), rooms, qty);
    if (await run(() => addRooms(project, rooms, type, labels, uid))) { setQty(1); setAdding(false); }
  }

  const visible = rooms.filter((r) => showArchived || !r.archived);
  const archivedCount = rooms.filter((r) => r.archived).length;

  return (
    <section className="space-y-2" aria-label="Pièces">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Pièces ({rooms.filter((r) => !r.archived).length})</h3>
        {archivedCount > 0 && (
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> archivées ({archivedCount})</label>
        )}
      </div>
      {canPlan && <ProjectGuide projectId={project.id} rooms={rooms} plan={plan} quotes={quotes} />}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {visible.length === 0 && <p className="text-sm text-slate-500">Aucune pièce. {canEdit ? "Ajoutez la première ci-dessous." : ""}</p>}
      {visible.map((r) => (
        <Accordion
          key={r.id}
          title={<span className="flex flex-wrap items-center gap-2">{r.label}
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ROOM_STATUS_STYLES[r.status]}`}>{ROOM_STATUS_LABELS[r.status]}</span>
            {r.archived && <span className="rounded bg-slate-200 px-1.5 text-xs dark:bg-slate-700">archivée</span>}</span>}
          subtitle={`${r.progress} %${r.totalCount > 0 ? ` · ${r.doneCount}/${r.totalCount} tâches` : ""}${canPlan && planTotal(plan[r.id]) > 0 ? ` · devis ${formatEuros(planTotal(plan[r.id]))}` : ""}`}
          actions={canEdit ? (
            <KebabMenu label={`Actions pour ${r.label}`} actions={[
              { label: "Modifier", icon: <Pencil size={16} />, onSelect: () => setRenaming({ id: r.id, label: r.label }) },
              { label: "Dupliquer", icon: <Copy size={16} />, onSelect: () => run(() => duplicateRoom(project, rooms, r.id, nextRoomLabels(r.type === "other" ? r.label : typeLabel(r.type), rooms, 1)[0], uid)) },
              r.archived
                ? { label: "Désarchiver", icon: <ArchiveRestore size={16} />, onSelect: () => run(() => setRoomArchived(project, rooms, r.id, false)) }
                : { label: "Archiver", icon: <Archive size={16} />, onSelect: () => run(() => setRoomArchived(project, rooms, r.id, true)) },
              { label: "Supprimer", icon: <Trash2 size={16} />, danger: true,
                onSelect: () => { if (window.confirm(`Supprimer « ${r.label} » ?`)) run(() => deleteRoom(project, rooms, r.id)); } },
            ]} />
          ) : undefined}
        >
          <div className="space-y-2 text-sm">
            <Bar value={r.progress} />
            {renaming?.id === r.id && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const label = renaming.label.trim(); if (label) run(async () => { await updateRoom(project, rooms, r.id, { label }); await syncRoomLabel(project.id, r.id, label); setRenaming(null); }); }}>
                <input aria-label="Nom de la pièce" className={field + " flex-1"} value={renaming.label} onChange={(e) => setRenaming({ id: r.id, label: e.target.value })} />
                <button type="submit" className="rounded-lg bg-brand-600 px-3 py-2 text-white">Renommer</button>
              </form>
            )}
            {r.totalCount > 0 ? (
              <p className="text-slate-500">Statut calculé automatiquement : toutes les tâches terminées ⇒ pièce terminée.</p>
            ) : canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>Statut :</span>
                {(Object.keys(ROOM_STATUS_LABELS) as RoomStatus[]).map((s) => (
                  <button key={s} aria-pressed={r.status === s} onClick={() => r.status !== s && run(() => updateRoom(project, rooms, r.id, { status: s }))}
                    className={`rounded-full border px-3 py-1 ${r.status === s ? "border-brand-600 bg-brand-600/10 font-medium" : "border-slate-300 dark:border-slate-700"}`}>
                    {ROOM_STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            ) : null}
            {canPlan && (
              <div role="tablist" aria-label={`Contenu de ${r.label}`} className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {([["tasks", "Tâches"], ["quote", "Prestations / devis"]] as const).map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={(tab[r.id] ?? "tasks") === k} onClick={() => setTab((t) => ({ ...t, [r.id]: k }))}
                    className={`rounded-lg px-3 py-2 font-medium ${(tab[r.id] ?? "tasks") === k ? "bg-white shadow dark:bg-slate-700" : "text-slate-600 dark:text-slate-300"}`}>{l}</button>
                ))}
              </div>
            )}
            {canPlan && tab[r.id] === "quote" ? (
              <RoomPlanPanel projectId={project.id} roomId={r.id} roomLabel={r.label} plan={plan[r.id]} uid={uid}
                copyFrom={rooms.filter((o) => o.id !== r.id && !o.archived && (plan[o.id]?.lines.length ?? 0) > 0).map((o) => ({ id: o.id, label: o.label, plan: plan[o.id] }))} />
            ) : (
            <div className="space-y-2">
              <p className="font-medium">Tâches</p>
              {tasks.filter((t) => t.roomId === r.id).length === 0 && <p className="text-slate-500">Aucune tâche.</p>}
              {tasks.filter((t) => t.roomId === r.id).map((t) => (
                <TaskItem key={t.id} task={t} me={who} nameOf={nameOf}
                  onEdit={canEdit ? () => setTaskForm({ room: r, task: t }) : undefined}
                  onDuplicate={canEdit ? () => run(() => createTasks(project.id, r.id, r.label, [{ ...draftFromTask(t), dueDate: "" }], uid)) : undefined}
                  onDelete={canEdit ? () => run(() => deleteTask(t)) : undefined} />
              ))}
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setTaskForm({ room: r, task: null })} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-white"><Plus size={16} aria-hidden /> Tâche</button>
                  <button onClick={() => setLibrary(r)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700"><BookOpen size={16} aria-hidden /> Bibliothèque</button>
                </div>
              )}
            </div>
            )}
            {r.notes && <p className="whitespace-pre-wrap">{r.notes}</p>}
          </div>
        </Accordion>
      ))}

      {canEdit && !adding && (
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">
          <Plus size={16} aria-hidden /> Ajouter une pièce
        </button>
      )}
      {canEdit && adding && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
          <label className="space-y-1 text-xs"><span>Type de pièce</span>
            <select aria-label="Type de pièce" className={field + " block"} value={type} onChange={(e) => setType(e.target.value)}>
              {ROOM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select></label>
          {type === "other" ? (
            <label className="space-y-1 text-xs"><span>Nom</span>
              <input aria-label="Nom de la nouvelle pièce" className={field + " block"} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="ex : Buanderie" /></label>
          ) : (
            <label className="space-y-1 text-xs"><span>Quantité</span>
              <select aria-label="Quantité" className={field + " block w-20"} value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select></label>
          )}
          <button onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white">
            <Plus size={16} aria-hidden /> Ajouter
          </button>
          <button onClick={() => { setAdding(false); setError(null); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700">Annuler</button>
        </div>
      )}
      {taskForm && (
        <TaskForm title={taskForm.task ? "Modifier la tâche" : `Nouvelle tâche — ${taskForm.room.label}`} assignable={assignable} externals={externals}
          initial={taskForm.task ? draftFromTask(taskForm.task) : emptyDraft()} onClose={() => setTaskForm(null)}
          onSave={(d) => taskForm.task ? updateTask(taskForm.task, d) : createTasks(project.id, taskForm.room.id, taskForm.room.label, [d], uid)} />
      )}
      {library && (
        <LibraryPicker roomLabel={library.label} onClose={() => setLibrary(null)} onAdd={(d) => createTasks(project.id, library.id, library.label, d, uid)} />
      )}
    </section>
  );
}
