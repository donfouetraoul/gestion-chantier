"use client";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { TaskItem } from "@/components/TaskItem";
import { todayIso } from "@/lib/projects";
import { groupMyTasks, type Task } from "@/lib/tasks";
import { watchMyTasks } from "@/lib/tasksDb";

const SECTIONS = [
  { key: "late", title: "En retard" }, { key: "today", title: "Aujourd'hui" }, { key: "upcoming", title: "À venir" },
  { key: "noDate", title: "Sans date" }, { key: "done", title: "Terminées" },
] as const;

export default function MyTasksPage() {
  const { state } = useAuth();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const profile = state.status === "ready" ? state.profile : null;
  const uid = profile?.uid ?? "";

  useEffect(() => (uid ? watchMyTasks(uid, setTasks) : undefined), [uid]);
  const groups = useMemo(() => groupMyTasks(tasks ?? [], todayIso()), [tasks]);
  if (!profile) return null;

  const me = { uid, role: profile.role, displayName: profile.displayName };
  const total = tasks?.length ?? 0;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Mes tâches</h1>
      {tasks === null && <p className="text-slate-500">Chargement…</p>}
      {tasks !== null && total === 0 && <p className="text-slate-500">Aucune tâche ne vous est affectée.</p>}
      {SECTIONS.map(({ key, title }) => groups[key].length > 0 && (
        <section key={key} className="space-y-2" aria-label={title}>
          <h2 className="text-sm font-medium text-slate-600 dark:text-slate-400">{title} ({groups[key].length})</h2>
          {groups[key].map((t) => <TaskItem key={t.id} task={t} me={me} showRoom nameOf={() => "Intervenant"} />)}
        </section>
      ))}
    </div>
  );
}
