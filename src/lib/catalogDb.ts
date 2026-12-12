import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, writeBatch,
  type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { missingStarter, normalizeEquipment, type Equipment, type EquipmentData } from "@/lib/catalog";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function parseEquipment(id: string, d: DocumentData): Equipment {
  return {
    id, name: str(d.name), category: str(d.category) || "Autre", brand: str(d.brand), reference: str(d.reference),
    unit: str(d.unit) || "pièce", description: str(d.description), priceCents: typeof d.priceCents === "number" ? d.priceCents : 0, archived: d.archived === true,
  };
}

export function watchEquipment(cb: (items: Equipment[]) => void, onError?: (e: unknown) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "equipmentCatalog")), (s) => cb(s.docs.map((d) => parseEquipment(d.id, d.data()))), (e) => onError?.(e));
}

export async function createEquipment(data: EquipmentData, uid: string): Promise<void> {
  await addDoc(collection(getFirebase().db, "equipmentCatalog"), {
    ...normalizeEquipment(data), archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

export async function updateEquipment(id: string, data: EquipmentData): Promise<void> {
  await updateDoc(doc(getFirebase().db, "equipmentCatalog", id), { ...normalizeEquipment(data), updatedAt: serverTimestamp() });
}

export async function setEquipmentArchived(id: string, archived: boolean): Promise<void> {
  await updateDoc(doc(getFirebase().db, "equipmentCatalog", id), { archived, updatedAt: serverTimestamp() });
}

export async function deleteEquipment(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "equipmentCatalog", id));
}

/** Ajoute la liste de départ sans doublon ; renvoie le nombre d'équipements ajoutés. */
export async function seedEquipment(uid: string, existing: Pick<Equipment, "name" | "brand">[] = []): Promise<number> {
  const { db } = getFirebase();
  const todo = missingStarter(existing);
  for (let i = 0; i < todo.length; i += 400) {
    const batch = writeBatch(db);
    for (const e of todo.slice(i, i + 400)) {
      batch.set(doc(collection(db, "equipmentCatalog")), {
        ...normalizeEquipment(e), archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return todo.length;
}
