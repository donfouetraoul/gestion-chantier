import {
  addDoc, collection, deleteDoc, doc, getDocs, writeBatch, onSnapshot, query, serverTimestamp, updateDoc, where, type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { todayIso, type ProjectFinance } from "@/lib/projects";
import { parseRoom } from "@/lib/roomsDb";
import type { Room } from "@/lib/rooms";
import { QUOTE_STATUSES, newId, quoteTotal, type Quote, type QuoteDraft, type QuoteLine, type QuoteSection, type QuoteStatus } from "@/lib/quotes";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function parseLine(d: DocumentData): QuoteLine {
  return { id: str(d?.id) || newId(), equipmentId: str(d?.equipmentId), name: str(d?.name), description: str(d?.description), unit: str(d?.unit) || "pièce", qty: num(d?.qty), unitCents: num(d?.unitCents) };
}
function parseSection(d: DocumentData, i: number): QuoteSection {
  return {
    id: str(d?.id) || `s${i}`, roomId: str(d?.roomId), zone: str(d?.zone), label: str(d?.label),
    lines: Array.isArray(d?.lines) ? d.lines.map(parseLine) : [], labourLabel: str(d?.labourLabel), labourCents: num(d?.labourCents),
  };
}

export function parseQuote(id: string, d: DocumentData): Quote {
  const c = d.client ?? {};
  const status = QUOTE_STATUSES.includes(d.status) ? (d.status as QuoteStatus) : "draft";
  const q: Quote = {
    id, number: str(d.number), projectId: str(d.projectId), projectName: str(d.projectName), clientId: str(d.clientId),
    client: { name: str(c.name), contactName: str(c.contactName), email: str(c.email), phone: str(c.phone), address: str(c.address) },
    title: str(d.title), date: str(d.date), validityDays: num(d.validityDays) || 30, status,
    sections: Array.isArray(d.sections) ? d.sections.map(parseSection) : [],
    globalLabourLabel: str(d.globalLabourLabel), globalLabourCents: num(d.globalLabourCents), notes: str(d.notes), totalCents: 0,
    intro: str(d.intro), revision: num(d.revision), durationDays: num(d.durationDays), depositPercent: num(d.depositPercent),
    appliedAt: str(d.appliedAt) || undefined, appliedCents: typeof d.appliedCents === "number" ? d.appliedCents : undefined,
  };
  q.totalCents = quoteTotal(q);
  return q;
}

export function watchQuotes(cb: (q: Quote[]) => void, onError?: (e: unknown) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "quotes")), (s) =>
    cb(s.docs.map((d) => parseQuote(d.id, d.data())).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))), (e) => onError?.(e));
}

/** Firestore refuse les valeurs « undefined » : on retire les champs facultatifs absents. */
const clean = (q: QuoteDraft): QuoteDraft => {
  const out = { ...q, title: q.title.trim(), notes: q.notes.trim(), intro: q.intro.trim(), number: q.number.trim(), totalCents: quoteTotal(q) } as Record<string, unknown>;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as unknown as QuoteDraft;
};

export async function createQuote(q: QuoteDraft, uid: string): Promise<string> {
  const ref = await addDoc(collection(getFirebase().db, "quotes"), { ...clean(q), createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function saveQuote(id: string, q: QuoteDraft): Promise<void> {
  await updateDoc(doc(getFirebase().db, "quotes", id), { ...clean(q), updatedAt: serverTimestamp() });
}

export async function setQuoteStatus(id: string, status: QuoteStatus): Promise<void> {
  await updateDoc(doc(getFirebase().db, "quotes", id), { status, updatedAt: serverTimestamp() });
}

export async function deleteQuote(id: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "quotes", id));
}

/** Pièces d'un projet (lecture unique) pour préparer un nouveau devis. */
export async function fetchProjectRooms(projectId: string): Promise<Room[]> {
  const s = await getDocs(query(collection(getFirebase().db, "rooms"), where("projectId", "==", projectId)));
  return s.docs.map((d) => parseRoom(d.id, d.data()));
}

/**
 * Applique le devis accepté au projet, en un seul lot : montant facturé / matériel (finance du projet),
 * indicateur « matériel fourni » du projet si besoin, et trace sur le devis (date et montant appliqués).
 */
export async function applyQuoteToProject(quoteId: string, projectId: string, finance: ProjectFinance, materialIncluded: boolean, projectMaterialIncluded: boolean): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(db, "projectFinance", projectId), { ...finance, updatedAt: serverTimestamp() });
  if (materialIncluded !== projectMaterialIncluded) batch.update(doc(db, "projects", projectId), { materialIncluded, updatedAt: serverTimestamp() });
  batch.update(doc(db, "quotes", quoteId), { appliedAt: todayIso(), appliedCents: finance.billedAmount, updatedAt: serverTimestamp() });
  await batch.commit();
}
