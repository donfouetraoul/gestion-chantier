import { collection, doc, getDocs, query, where, writeBatch, type DocumentData, type DocumentReference } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { PRIORITIES, TASK_STATUSES, type Task } from "@/lib/tasks";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : 0);

export function parseTask(id: string, d: DocumentData): Task {
  return {
    id, projectId: str(d.projectId), roomId: str(d.roomId), roomLabel: str(d.roomLabel), name: str(d.name), description: str(d.description),
    categoryId: str(d.categoryId), priority: PRIORITIES.includes(d.priority) ? d.priority : "normal",
    assigneeIds: Array.isArray(d.assigneeIds) ? d.assigneeIds.filter((x: unknown): x is string => typeof x === "string") : [],
    externalIds: Array.isArray(d.externalIds) ? d.externalIds.filter((x: unknown): x is string => typeof x === "string") : [],
    estimatedMinutes: num(d.estimatedMinutes), actualMinutes: num(d.actualMinutes), dueDate: str(d.dueDate),
    status: TASK_STATUSES.includes(d.status) ? d.status : "todo", blockedReason: str(d.blockedReason), order: num(d.order),
  };
}

/** Tâches d'un projet (lecture ponctuelle) : utilisé par les duplications / suppressions et les recalculs. */
export async function fetchTasks(projectId: string): Promise<Task[]> {
  const s = await getDocs(query(collection(getFirebase().db, "tasks"), where("projectId", "==", projectId)));
  return s.docs.map((d) => parseTask(d.id, d.data()));
}

/**
 * Supprime des tâches AVEC leurs commentaires et photos (sous-collections), par lots de ≤ 400 opérations
 * (limite Firestore : 500). Les tâches sont supprimées en dernier pour que les règles puissent encore
 * retrouver le projet pendant la suppression des sous-documents.
 */
export async function deleteTasksCascade(tasks: Pick<Task, "id">[]): Promise<void> {
  const { db } = getFirebase();
  const refs: DocumentReference[] = [];
  for (const t of tasks) {
    for (const sub of ["comments", "photos"]) {
      const s = await getDocs(collection(db, "tasks", t.id, sub));
      s.docs.forEach((d) => refs.push(d.ref));
    }
  }
  tasks.forEach((t) => refs.push(doc(db, "tasks", t.id)));
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}
