import {
  addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch, type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import type { External, ExternalDraft, ExternalKind, ProjectExternalLine } from "@/lib/externals";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const kindOf = (v: unknown): ExternalKind => (v === "supplier" ? "supplier" : "worker");

export function parseExternal(id: string, d: DocumentData): External {
  return { id, kind: kindOf(d.kind), name: str(d.name), phone: str(d.phone), email: str(d.email), trade: str(d.trade), notes: str(d.notes), archived: d.archived === true };
}
export function parseLine(id: string, d: DocumentData): ProjectExternalLine {
  return {
    id, projectId: str(d.projectId), externalId: str(d.externalId), externalName: str(d.externalName), kind: kindOf(d.kind),
    label: str(d.label), amount: typeof d.amount === "number" ? d.amount : 0, paid: d.paid === true,
  };
}

const clean = (d: ExternalDraft) => ({ kind: d.kind, name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim(), trade: d.trade.trim(), notes: d.notes.trim() });

export function watchExternals(cb: (e: External[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "externals")), (s) => cb(s.docs.map((d) => parseExternal(d.id, d.data()))));
}

export async function createExternal(d: ExternalDraft, uid: string): Promise<string> {
  const ref = await addDoc(collection(getFirebase().db, "externals"), { ...clean(d), archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function updateExternal(e: External, d: ExternalDraft): Promise<void> {
  const { id, ...rest } = e;
  await updateDoc(doc(getFirebase().db, "externals", id), { ...rest, ...clean(d), updatedAt: serverTimestamp() });
}

export async function setExternalArchived(e: External, archived: boolean): Promise<void> {
  const { id, ...rest } = e;
  await updateDoc(doc(getFirebase().db, "externals", id), { ...rest, archived, updatedAt: serverTimestamp() });
}

/** Suppression refusée côté écran si la personne a encore des lignes de rémunération (l'archivage est conseillé). */
export async function deleteExternal(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "externals", id));
}

export async function externalHasLines(id: string): Promise<boolean> {
  const s = await getDocs(query(collection(getFirebase().db, "projectExternals"), where("externalId", "==", id)));
  return !s.empty;
}

// ------------------------------------------------ lignes de rémunération (administrateur uniquement)

export function watchProjectLines(projectId: string, cb: (l: ProjectExternalLine[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "projectExternals"), where("projectId", "==", projectId));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => parseLine(d.id, d.data())).sort((a, b) => a.externalName.localeCompare(b.externalName, "fr"))));
}

/** Toutes les lignes de rémunération (écran Finances, administrateur). */
export function watchAllLines(cb: (l: ProjectExternalLine[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "projectExternals")), (s) => cb(s.docs.map((d) => parseLine(d.id, d.data()))));
}

export async function addLine(projectId: string, e: Pick<External, "id" | "name" | "kind">, label: string, amount: number, uid: string): Promise<void> {
  await addDoc(collection(getFirebase().db, "projectExternals"), {
    projectId, externalId: e.id, externalName: e.name, kind: e.kind, label: label.trim(), amount, paid: false,
    createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

export async function updateLine(l: ProjectExternalLine, patch: Partial<Pick<ProjectExternalLine, "label" | "amount" | "paid">>): Promise<void> {
  const { id, ...rest } = l;
  await updateDoc(doc(getFirebase().db, "projectExternals", id), { ...rest, ...patch, updatedAt: serverTimestamp() });
}

export async function deleteLine(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "projectExternals", id));
}

/** Supprime les lignes d'un projet (appelé par la suppression d'un projet, par lots). */
export async function deleteProjectLines(projectId: string): Promise<void> {
  const { db } = getFirebase();
  const s = await getDocs(query(collection(db, "projectExternals"), where("projectId", "==", projectId)));
  for (let i = 0; i < s.docs.length; i += 400) {
    const b = writeBatch(db);
    s.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
    await b.commit();
  }
}
