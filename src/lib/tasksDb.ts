import {
  addDoc, collection, collection as col, deleteDoc, doc, getDoc, getDocs, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where, writeBatch, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { todayIso } from "@/lib/projects";
import { parseProject } from "@/lib/projectsDb";
import { parseRoom } from "@/lib/roomsDb";
import { syncProject } from "@/lib/rooms";
import { deleteTasksCascade, fetchTasks, parseTask } from "@/lib/taskData";
import { roomFromTasks, type Task, type TaskDraft, type TaskStatus } from "@/lib/tasks";

export interface TaskComment { id: string; authorId: string; authorName: string; text: string; createdAt: number }
export interface TaskPhoto { id: string; data: string; width: number; height: number; uploadedBy: string; uploadedByName: string }

export function watchProjectTasks(projectId: string, cb: (t: Task[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "tasks"), where("projectId", "==", projectId));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => parseTask(d.id, d.data())).sort((a, b) => a.order - b.order)));
}

/** Personnel : toutes les tâches (tableau de bord). */
export function watchAllTasks(cb: (t: Task[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "tasks")), (s) => cb(s.docs.map((d) => parseTask(d.id, d.data()))));
}

/** « Mes tâches » : la requête filtre sur assigneeIds, ce que les règles peuvent prouver pour un intervenant. */
export function watchMyTasks(uid: string, cb: (t: Task[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "tasks"), where("assigneeIds", "array-contains", uid));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => parseTask(d.id, d.data()))));
}

/**
 * Recalcule la pièce (compteurs, statut, avancement) puis le projet (avancement, « terminé » auto)
 * à partir de l'état frais des pièces et tâches, dans le MÊME lot d'écriture que le changement de tâche.
 * `mutate` reçoit la liste des tâches et la modifie (ajout / modif / suppression) ; elle retourne la liste finale.
 */
async function applyAndRecompute(projectId: string, roomIds: string[], mutate: (batch: ReturnType<typeof writeBatch>, tasks: Task[]) => Task[]): Promise<void> {
  const { db } = getFirebase();
  const [projectSnap, roomsSnap, tasks] = await Promise.all([
    getDoc(doc(db, "projects", projectId)),
    getDocs(query(col(db, "rooms"), where("projectId", "==", projectId))),
    fetchTasks(projectId),
  ]);
  const batch = writeBatch(db);
  const nextTasks = mutate(batch, tasks);
  const rooms = roomsSnap.docs.map((d) => parseRoom(d.id, d.data()));
  const nextRooms = rooms.map((r) => {
    if (!roomIds.includes(r.id)) return r;
    const calc = roomFromTasks(r.status, nextTasks.filter((t) => t.roomId === r.id));
    batch.update(doc(db, "rooms", r.id), { ...calc, updatedAt: serverTimestamp() });
    return { ...r, ...calc };
  });
  if (projectSnap.exists()) {
    const patch = syncProject(parseProject(projectSnap.id, projectSnap.data()), nextRooms, todayIso());
    if (patch) batch.update(doc(db, "projects", projectId), { ...patch, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export function createTasks(projectId: string, roomId: string, roomLabel: string, drafts: TaskDraft[], uid: string): Promise<void> {
  return applyAndRecompute(projectId, [roomId], (batch, tasks) => {
    const { db } = getFirebase();
    let order = tasks.filter((t) => t.roomId === roomId).reduce((m, t) => Math.max(m, t.order), 0) + 1;
    const created: Task[] = [];
    for (const d of drafts) {
      const ref = doc(collection(db, "tasks"));
      const task: Task = {
        id: ref.id, projectId, roomId, roomLabel, name: d.name.trim(), description: d.description.trim(), categoryId: d.categoryId,
        priority: d.priority, assigneeIds: d.assigneeIds, externalIds: d.externalIds, estimatedMinutes: d.estimatedMinutes, actualMinutes: 0, dueDate: d.dueDate,
        status: "todo", blockedReason: "", order: order++,
      };
      const { id: _id, ...data } = task;
      batch.set(ref, { ...data, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      created.push(task);
    }
    return [...tasks, ...created];
  });
}

/** Modification staff (nom, description, priorité, affectation, temps estimé, date). Le statut ne change pas ici. */
export async function updateTask(task: Task, d: TaskDraft): Promise<void> {
  const { id, ...rest } = task;
  await updateDoc(doc(getFirebase().db, "tasks", id), {
    ...rest, name: d.name.trim(), description: d.description.trim(), categoryId: d.categoryId, priority: d.priority,
    assigneeIds: d.assigneeIds, externalIds: d.externalIds, estimatedMinutes: d.estimatedMinutes, dueDate: d.dueDate, updatedAt: serverTimestamp(),
  });
}

/** Changement de statut : la pièce et le projet sont recalculés dans le même lot. « Bloquée » mémorise un motif. */
export function setTaskStatus(task: Task, status: TaskStatus, blockedReason = ""): Promise<void> {
  return applyAndRecompute(task.projectId, [task.roomId], (batch, tasks) => {
    batch.update(doc(getFirebase().db, "tasks", task.id), {
      status, blockedReason: status === "blocked" ? blockedReason.trim().slice(0, 500) : "", updatedAt: serverTimestamp(),
    });
    return tasks.map((t) => (t.id === task.id ? { ...t, status } : t));
  });
}

export async function setActualMinutes(taskId: string, minutes: number): Promise<void> {
  await updateDoc(doc(getFirebase().db, "tasks", taskId), { actualMinutes: minutes, updatedAt: serverTimestamp() });
}

export async function deleteTask(task: Task): Promise<void> {
  await deleteTasksCascade([task]);
  await applyAndRecompute(task.projectId, [task.roomId], (_b, tasks) => tasks.filter((t) => t.id !== task.id));
}

/** Renommage d'une pièce : le libellé affiché dans « Mes tâches » est mis à jour. */
export async function syncRoomLabel(projectId: string, roomId: string, label: string): Promise<void> {
  const tasks = (await fetchTasks(projectId)).filter((t) => t.roomId === roomId);
  for (let i = 0; i < tasks.length; i += 400) {
    const batch = writeBatch(getFirebase().db);
    tasks.slice(i, i + 400).forEach((t) => batch.update(doc(getFirebase().db, "tasks", t.id), { roomLabel: label, updatedAt: serverTimestamp() }));
    await batch.commit();
  }
}

// ------------------------------------------------------------------ commentaires & photos

export function watchComments(taskId: string, cb: (c: TaskComment[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "tasks", taskId, "comments"), orderBy("createdAt", "asc"));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({
    id: d.id, authorId: String(d.get("authorId") ?? ""), authorName: String(d.get("authorName") ?? ""), text: String(d.get("text") ?? ""),
    createdAt: d.get("createdAt")?.toMillis?.() ?? Date.now(),
  }))));
}

export async function addComment(taskId: string, uid: string, authorName: string, text: string): Promise<void> {
  await addDoc(collection(getFirebase().db, "tasks", taskId, "comments"), { authorId: uid, authorName, text: text.trim(), createdAt: serverTimestamp() });
}

export async function deleteComment(taskId: string, id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "tasks", taskId, "comments", id));
}

export function watchPhotos(taskId: string, cb: (p: TaskPhoto[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "tasks", taskId, "photos"), orderBy("createdAt", "asc"));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({
    id: d.id, data: String(d.get("data") ?? ""), width: Number(d.get("width")) || 0, height: Number(d.get("height")) || 0,
    uploadedBy: String(d.get("uploadedBy") ?? ""), uploadedByName: String(d.get("uploadedByName") ?? ""),
  }))));
}

export async function addPhoto(taskId: string, uid: string, name: string, photo: { data: string; width: number; height: number }): Promise<void> {
  await addDoc(collection(getFirebase().db, "tasks", taskId, "photos"), { ...photo, uploadedBy: uid, uploadedByName: name, createdAt: serverTimestamp() });
}

export async function deletePhoto(taskId: string, id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "tasks", taskId, "photos", id));
}
