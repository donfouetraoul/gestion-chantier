import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { DEFAULT_COMPANY, normalizeCompany, parseCompany, type Company } from "@/lib/company";

export function watchCompany(cb: (c: Company) => void, onError?: (e: unknown) => void): Unsubscribe {
  return onSnapshot(doc(getFirebase().db, "settings", "company"), (s) => cb(parseCompany(s.data())), (e) => { cb(DEFAULT_COMPANY); onError?.(e); });
}

export async function saveCompany(c: Company): Promise<void> {
  await setDoc(doc(getFirebase().db, "settings", "company"), { ...normalizeCompany(c), updatedAt: serverTimestamp() });
}
