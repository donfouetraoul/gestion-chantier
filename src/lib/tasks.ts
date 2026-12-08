import { roomAuto, type RoomStatus } from "@/lib/rooms";

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type TaskPriority = "low" | "normal" | "high" | "urgent";

export const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "blocked", "done"];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { todo: "À faire", in_progress: "En cours", blocked: "Bloquée", done: "Terminée" };
export const TASK_STATUS_STYLES: Record<TaskStatus, string> = {
  todo: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  in_progress: "bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100",
  blocked: "bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100",
  done: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
};
export const PRIORITIES: TaskPriority[] = ["low", "normal", "high", "urgent"];
export const PRIORITY_LABELS: Record<TaskPriority, string> = { low: "Basse", normal: "Normale", high: "Haute", urgent: "Urgente" };

export interface Task {
  id: string;
  projectId: string;
  roomId: string;
  roomLabel: string;
  name: string;
  description: string;
  categoryId: string;
  priority: TaskPriority;
  assigneeIds: string[];
  externalIds: string[]; // intervenants externes (sans compte)
  estimatedMinutes: number;
  actualMinutes: number;
  dueDate: string; // AAAA-MM-JJ ou ""
  status: TaskStatus;
  blockedReason: string;
  order: number;
}

export interface TaskDraft {
  name: string;
  description: string;
  categoryId: string;
  priority: TaskPriority;
  assigneeIds: string[];
  externalIds: string[];
  estimatedMinutes: number;
  dueDate: string;
}

export const emptyDraft = (): TaskDraft => ({ name: "", description: "", categoryId: "", priority: "normal", assigneeIds: [], externalIds: [], estimatedMinutes: 0, dueDate: "" });

export function validateTaskDraft(d: TaskDraft): string | null {
  if (!d.name.trim()) return "Le nom de la tâche est obligatoire.";
  if (d.name.trim().length > 140) return "Le nom est trop long (140 caractères maximum).";
  if (d.description.length > 2000) return "La description est trop longue (2000 caractères maximum).";
  if (d.estimatedMinutes < 0 || d.estimatedMinutes > 60000) return "Le temps estimé est invalide.";
  if (d.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(d.dueDate)) return "La date prévue est invalide.";
  if (d.assigneeIds.length > 20 || d.externalIds.length > 20) return "20 intervenants maximum par tâche.";
  return null;
}

/** « 2,5 » → 150 ; « 1h30 » → 90 ; « 90min » → 90 ; un nombre seul = des heures. null si invalide, plafonné à 1000 h. */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, "").replace(",", ".");
  if (s === "") return 0;
  let minutes: number;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d+)h(\d{1,2})?(?:min)?$/))) minutes = Number(m[1]) * 60 + Number(m[2] ?? 0);
  else if ((m = s.match(/^(\d+(?:\.\d+)?)(?:min|mn|m)$/))) minutes = Math.round(Number(m[1]));
  else if ((m = s.match(/^(\d+(?:\.\d+)?)h?$/))) minutes = Math.round(Number(m[1]) * 60);
  else return null;
  return Number.isFinite(minutes) && minutes >= 0 && minutes <= 60000 ? minutes : null;
}

/** 150 → « 2 h 30 », 45 → « 45 min », 0 → « — ». */
export function formatMinutes(min: number): string {
  if (!min || min <= 0) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/** Compteurs et statut d'une pièce déduits de ses tâches (sans tâche : le statut manuel est conservé). */
export function roomFromTasks(manualStatus: RoomStatus, tasks: Pick<Task, "status">[]): { status: RoomStatus; progress: number; doneCount: number; totalCount: number } {
  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const activeCount = tasks.filter((t) => t.status === "in_progress" || t.status === "blocked").length;
  return { ...roomAuto({ status: manualStatus, doneCount, totalCount, activeCount }), doneCount, totalCount };
}

export function isTaskLate(t: Pick<Task, "dueDate" | "status">, today: string): boolean {
  return t.status !== "done" && t.dueDate !== "" && t.dueDate < today;
}

export interface MyTaskGroups { late: Task[]; today: Task[]; upcoming: Task[]; noDate: Task[]; done: Task[] }

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

export function groupMyTasks(tasks: Task[], today: string): MyTaskGroups {
  const g: MyTaskGroups = { late: [], today: [], upcoming: [], noDate: [], done: [] };
  for (const t of tasks) {
    if (t.status === "done") g.done.push(t);
    else if (!t.dueDate) g.noDate.push(t);
    else if (t.dueDate < today) g.late.push(t);
    else if (t.dueDate === today) g.today.push(t);
    else g.upcoming.push(t);
  }
  const byPrio = (a: Task, b: Task) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name);
  for (const k of ["late", "today", "upcoming", "noDate"] as const) g[k].sort(byPrio);
  return g;
}

/** Le staff change toutes les tâches ; un intervenant seulement celles qui lui sont affectées. */
export function canChangeStatus(role: string | undefined, uid: string, t: Pick<Task, "assigneeIds">): boolean {
  if (role === "superadmin" || role === "admin" || role === "manager") return true;
  return role === "worker" && t.assigneeIds.includes(uid);
}
