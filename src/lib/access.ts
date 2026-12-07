import type { User } from "firebase/auth";
import {
  collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { parseUserProfile } from "@/lib/auth/profile";
import type { Role, UserProfile } from "@/types/user";

export interface AccessRequest {
  uid: string;
  email: string;
  displayName: string;
}

/** Données d'une demande d'accès à partir d'un compte Google (pur, testé). */
export function buildAccessRequest(user: { email: string | null; displayName: string | null }) {
  const email = (user.email ?? "").trim().toLowerCase();
  return { email, displayName: user.displayName?.trim() || email || "Sans nom" };
}

/**
 * Première connexion du propriétaire : tente de créer son profil administrateur.
 * Les règles Firestore ne l'acceptent QUE pour l'adresse e-mail propriétaire ; sinon → false.
 */
export async function claimOwnerIfEligible(user: User): Promise<boolean> {
  const { db } = getFirebase();
  const { email, displayName } = buildAccessRequest(user);
  try {
    await setDoc(doc(db, "users", user.uid), {
      email, displayName, role: "admin", active: true,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  } catch {
    return false;
  }
  const settings = doc(db, "settings", "app");
  if (!(await getDoc(settings)).exists()) {
    await setDoc(settings, { maintenancePercent: 2, updatedAt: serverTimestamp() });
  }
  return true;
}

/** Enregistre une demande d'accès (une seule par compte). */
export async function ensureAccessRequest(user: User): Promise<void> {
  const { db } = getFirebase();
  const ref = doc(db, "accessRequests", user.uid);
  if ((await getDoc(ref)).exists()) return;
  await setDoc(ref, { ...buildAccessRequest(user), requestedAt: serverTimestamp() });
}

export function watchAccessRequests(cb: (r: AccessRequest[]) => void): Unsubscribe {
  const { db } = getFirebase();
  return onSnapshot(query(collection(db, "accessRequests")), (snap) =>
    cb(snap.docs.map((d) => ({ uid: d.id, email: String(d.get("email") ?? ""), displayName: String(d.get("displayName") ?? "") }))),
  );
}

export function watchUsers(cb: (u: UserProfile[]) => void): Unsubscribe {
  const { db } = getFirebase();
  return onSnapshot(query(collection(db, "users")), (snap) =>
    cb(snap.docs.map((d) => parseUserProfile(d.id, d.data())).filter((u): u is UserProfile => u !== null)),
  );
}

/** Accorde l'accès : crée le profil avec le rôle choisi et supprime la demande (une seule opération). */
export async function approveRequest(req: AccessRequest, role: Role): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(db, "users", req.uid), {
    email: req.email, displayName: req.displayName, role, active: true,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, "accessRequests", req.uid));
  await batch.commit();
}

export async function rejectRequest(uid: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "accessRequests", uid));
}

export async function updateUserAccess(uid: string, changes: { role?: Role; active?: boolean }): Promise<void> {
  await updateDoc(doc(getFirebase().db, "users", uid), { ...changes, updatedAt: serverTimestamp() });
}
