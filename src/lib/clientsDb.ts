import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where,
  type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { duplicateName, normalizeClient, type Client, type ClientData, type ClientKind } from "@/lib/clients";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function parseClient(id: string, d: DocumentData): Client {
  return {
    id,
    name: str(d.name),
    kind: (d.kind === "company" ? "company" : "individual") as ClientKind,
    contactName: str(d.contactName), phone: str(d.phone), email: str(d.email),
    street: str(d.street), zip: str(d.zip), city: str(d.city), notes: str(d.notes),
    archived: d.archived === true,
  };
}

export function watchClients(cb: (c: Client[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "clients")), (s) => cb(s.docs.map((d) => parseClient(d.id, d.data()))));
}

export async function createClient(data: ClientData, uid: string): Promise<void> {
  await addDoc(collection(getFirebase().db, "clients"), {
    ...normalizeClient(data), archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

export async function updateClient(id: string, data: ClientData): Promise<void> {
  await updateDoc(doc(getFirebase().db, "clients", id), { ...normalizeClient(data), updatedAt: serverTimestamp() });
}

export async function setClientArchived(id: string, archived: boolean): Promise<void> {
  await updateDoc(doc(getFirebase().db, "clients", id), { archived, updatedAt: serverTimestamp() });
}

export async function duplicateClient(c: Client, uid: string): Promise<void> {
  const { id: _id, archived: _a, ...data } = c;
  await createClient({ ...data, name: duplicateName(c.name) }, uid);
}

export async function deleteClient(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "clients", id));
}

export interface HistoryItem {
  id: string;
  label: string;
  status: string;
}

/** Historique : projets (Phase 4) et contrats d'entretien (Phase 9) rattachés au client. */
export function watchClientProjects(clientId: string, cb: (i: HistoryItem[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "projects"), where("clientId", "==", clientId));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, label: str(d.get("name")) || "Projet", status: str(d.get("status")) }))));
}

export function watchClientContracts(clientId: string, cb: (i: HistoryItem[]) => void): Unsubscribe {
  const q = query(collection(getFirebase().db, "maintenanceContracts"), where("clientId", "==", clientId));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, label: str(d.get("equipment")) || "Contrat", status: str(d.get("status")) }))));
}
