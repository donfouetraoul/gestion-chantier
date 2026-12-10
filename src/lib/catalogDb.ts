import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, writeBatch,
  type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { normalizeEquipment, STARTER_EQUIPMENT, type Equipment, type EquipmentData } from "@/lib/catalog";

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function parseEquipment(id: string, d: DocumentData): Equipment {
  return {
    id, name: str(d.name), category: str(d.category) || "Autre", brand: str(d.brand), reference: str(d.reference),
    unit: str(d.unit) || "pièce", priceCents: typeof d.priceCents === "number" ? d.priceCents : 0, archived: d.archived === true,
  };
}

export function watchEquipment(cb: (items: Equipment[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "equipmentCatalog")), (s) => cb(s.docs.map((d) => parseEquipment(d.id, d.data()))));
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

export async function seedEquipment(uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  for (const e of STARTER_EQUIPMENT) {
    batch.set(doc(collection(db, "equipmentCatalog")), {
      ...normalizeEquipment(e), archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}
