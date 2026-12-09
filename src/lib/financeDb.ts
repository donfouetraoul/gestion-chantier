import { addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch, type Unsubscribe } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import type { Transaction, TransactionDraft } from "@/lib/finance";

export function watchTransactions(cb: (t: Transaction[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "transactions")), (s) =>
    cb(s.docs.map((d) => ({
      id: d.id, projectId: String(d.get("projectId") ?? ""), type: d.get("type") === "income" ? "income" : "expense",
      category: d.get("category") ?? "other", amount: Number(d.get("amount")) || 0, date: String(d.get("date") ?? ""), label: String(d.get("label") ?? ""),
    }))),
  );
}

export async function saveTransaction(id: string | null, d: TransactionDraft, cents: number, uid: string): Promise<void> {
  const data = { projectId: d.projectId, type: d.type, category: d.category, amount: cents, date: d.date, label: d.label.trim() };
  const { db } = getFirebase();
  if (id) await updateDoc(doc(db, "transactions", id), { ...data, updatedAt: serverTimestamp() });
  else await addDoc(collection(db, "transactions"), { ...data, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function deleteTransaction(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "transactions", id));
}

/** Supprime les écritures d'un projet (suppression du projet). */
export async function deleteProjectTransactions(projectId: string): Promise<void> {
  const { db } = getFirebase();
  const s = await getDocs(query(collection(db, "transactions"), where("projectId", "==", projectId)));
  for (let i = 0; i < s.docs.length; i += 400) {
    const b = writeBatch(db);
    s.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
    await b.commit();
  }
}
