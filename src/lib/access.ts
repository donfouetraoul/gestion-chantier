import type { User } from "firebase/auth";
import {
  collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { parseUserProfile } from "@/lib/auth/profile";
import { ROLES, type Role, type UserProfile } from "@/types/user";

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
  // Les adresses autorisées sont écrites dans firestore.rules : le propriétaire devient « superadmin »,
  // le chef de chantier « admin ». On tente les deux rôles ; les règles n'en acceptent qu'un au maximum.
  let created: Role | null = null;
  for (const role of ["superadmin", "admin"] as const) {
    try {
      await setDoc(doc(db, "users", user.uid), {
        email, displayName, role, active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      created = role;
      break;
    } catch {
      /* essai suivant */
    }
  }
  if (!created) return false;
  if (created === "superadmin") {
    try {
      const settings = doc(db, "settings", "app");
      if (!(await getDoc(settings)).exists()) await setDoc(settings, { maintenancePercent: 2, updatedAt: serverTimestamp() });
    } catch { /* sans gravité : réglage créé plus tard */ }
  }
  await deleteDoc(doc(db, "accessRequests", user.uid)).catch(() => {});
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

// ---------------------------------------------------------------- Phase 2

export interface Invitation {
  email: string;
  role: Role;
}

/** Première connexion d'une personne invitée : accès immédiat avec le rôle prévu (sinon false). */
export async function acceptInvitationIfAny(user: User): Promise<boolean> {
  const { db } = getFirebase();
  const { email, displayName } = buildAccessRequest(user);
  if (!email) return false;
  const inviteRef = doc(db, "invitations", email);
  try {
    const snap = await getDoc(inviteRef);
    const role = snap.get("role");
    if (!snap.exists() || !ROLES.includes(role)) return false;
    const batch = writeBatch(db);
    batch.set(doc(db, "users", user.uid), {
      email, displayName, role, active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.delete(inviteRef);
    batch.delete(doc(db, "accessRequests", user.uid));
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function createInvitation(email: string, role: Role, invitedBy: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  await setDoc(doc(getFirebase().db, "invitations", clean), {
    email: clean, role, invitedBy, createdAt: serverTimestamp(),
  });
}

export async function deleteInvitation(email: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "invitations", email));
}

export function watchInvitations(cb: (i: Invitation[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "invitations")), (snap) =>
    cb(snap.docs.map((d) => ({ email: d.id, role: d.get("role") as Role }))),
  );
}

/** Nom et téléphone : l'admin pour tous, chacun pour soi-même (mêmes champs que les règles autorisent). */
export async function updateUserDetails(uid: string, d: { displayName: string; phone: string }): Promise<void> {
  await updateDoc(doc(getFirebase().db, "users", uid), {
    displayName: d.displayName.trim(),
    phone: d.phone.trim(),
    updatedAt: serverTimestamp(),
  });
}

/** Taux horaire en centimes (collection réservée à l'admin). null = supprimer le taux. */
export async function setHourlyRate(uid: string, cents: number | null): Promise<void> {
  const ref = doc(getFirebase().db, "userRates", uid);
  if (cents === null) await deleteDoc(ref);
  else await setDoc(ref, { hourlyRate: cents, updatedAt: serverTimestamp() });
}

export function watchRates(cb: (rates: Record<string, number>) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "userRates")), (snap) => {
    const out: Record<string, number> = {};
    snap.docs.forEach((d) => {
      const v = d.get("hourlyRate");
      if (typeof v === "number") out[d.id] = v;
    });
    cb(out);
  });
}
