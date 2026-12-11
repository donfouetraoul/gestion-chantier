import {
  collection, deleteDoc, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where, writeBatch,
  type DocumentData, type Unsubscribe,
} from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import {
  nextAfterClose, normalizeContract,
  type Contract, type ContractData, type ContractFinance, type Frequency, type Intervention, type InterventionStatus, type PaymentMode, type ScheduleItem,
} from "@/lib/contracts";
import { computeCharge } from "@/lib/ledger";
import { getFeeSettings } from "@/lib/ledgerDb";
import { todayIso } from "@/lib/projects";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : 0);

export function parseContract(id: string, d: DocumentData): Contract {
  return {
    id, clientId: str(d.clientId), clientName: str(d.clientName), address: str(d.address), equipment: str(d.equipment),
    technicianId: str(d.technicianId), technicianName: str(d.technicianName), frequency: (d.frequency === "monthly" ? "monthly" : "annual") as Frequency,
    firstDate: str(d.firstDate), notes: str(d.notes), status: d.status === "ended" ? "ended" : "active", archived: d.archived === true,
  };
}

export function parseIntervention(id: string, d: DocumentData): Intervention {
  return {
    id, contractId: str(d.contractId), technicianId: str(d.technicianId), plannedDate: str(d.plannedDate),
    status: (["planned", "done", "cancelled"].includes(d.status) ? d.status : "planned") as InterventionStatus,
    reportNotes: str(d.reportNotes), doneAt: str(d.doneAt), previousId: str(d.previousId),
  };
}

export function parseContractFinance(d: DocumentData | undefined): ContractFinance | null {
  if (!d) return null;
  const mode: PaymentMode = d.paymentMode === "monthly" || d.paymentMode === "schedule" ? d.paymentMode : "annual";
  const schedule: ScheduleItem[] = Array.isArray(d.schedule)
    ? d.schedule.map((s: DocumentData) => ({ dueDate: str(s?.dueDate), amount: num(s?.amount), paidAt: str(s?.paidAt) }))
    : [];
  return { annualPrice: num(d.annualPrice), paymentMode: mode, schedule };
}

/** Le personnel voit tout ; un technicien ne voit que ce qui lui est affecté (exigé par les règles de sécurité). */
export function watchContracts(isStaff: boolean, uid: string, cb: (c: Contract[]) => void): Unsubscribe {
  const col = collection(getFirebase().db, "maintenanceContracts");
  const q = isStaff ? query(col) : query(col, where("technicianId", "==", uid));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => parseContract(d.id, d.data()))));
}

export function watchInterventions(isStaff: boolean, uid: string, cb: (i: Intervention[]) => void): Unsubscribe {
  const col = collection(getFirebase().db, "maintenanceInterventions");
  const q = isStaff ? query(col) : query(col, where("technicianId", "==", uid));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => parseIntervention(d.id, d.data()))));
}

/** Administrateur : tarifs de tous les contrats (id du contrat → finance). */
export function watchContractFinances(cb: (m: Record<string, ContractFinance>) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "contractFinance")), (s) => {
    const out: Record<string, ContractFinance> = {};
    s.docs.forEach((d) => { const f = parseContractFinance(d.data()); if (f) out[d.id] = f; });
    cb(out);
  });
}

function financeDoc(f: ContractFinance) {
  return { annualPrice: f.annualPrice, paymentMode: f.paymentMode, schedule: f.schedule, updatedAt: serverTimestamp() };
}

/** Création : contrat + 1re intervention (+ tarifs si administrateur) dans un seul lot. */
export async function createContract(data: ContractData, finance: ContractFinance | null, uid: string): Promise<void> {
  const { db } = getFirebase();
  const n = normalizeContract(data);
  const batch = writeBatch(db);
  const ref = doc(collection(db, "maintenanceContracts"));
  batch.set(ref, { ...n, status: "active", archived: false, createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  batch.set(doc(collection(db, "maintenanceInterventions")), {
    contractId: ref.id, technicianId: n.technicianId, plannedDate: n.firstDate, status: "planned", reportNotes: "", doneAt: "", previousId: "",
    createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  if (finance) batch.set(doc(db, "contractFinance", ref.id), financeDoc(finance));
  await batch.commit();
}

/** Modification : si le technicien change, les interventions encore prévues lui sont réaffectées. */
export async function updateContract(c: Contract, data: ContractData, finance: ContractFinance | null): Promise<void> {
  const { db } = getFirebase();
  const n = normalizeContract(data);
  const batch = writeBatch(db);
  const { firstDate: _f, ...rest } = n;
  batch.update(doc(db, "maintenanceContracts", c.id), { ...rest, updatedAt: serverTimestamp() });
  if (n.technicianId !== c.technicianId) {
    const s = await getDocs(query(collection(db, "maintenanceInterventions"), where("contractId", "==", c.id), where("status", "==", "planned")));
    s.docs.forEach((d) => batch.update(d.ref, { technicianId: n.technicianId, updatedAt: serverTimestamp() }));
  }
  if (finance) batch.set(doc(db, "contractFinance", c.id), financeDoc(finance));
  await batch.commit();
}

export async function setContractStatus(c: Contract, patch: { status?: "active" | "ended"; archived?: boolean }): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, "maintenanceContracts", c.id), { ...patch, updatedAt: serverTimestamp() });
  // Un contrat terminé ou archivé n'a plus d'intervention à venir.
  if (patch.status === "ended" || patch.archived === true) {
    const s = await getDocs(query(collection(db, "maintenanceInterventions"), where("contractId", "==", c.id), where("status", "==", "planned")));
    s.docs.forEach((d) => batch.update(d.ref, { status: "cancelled", updatedAt: serverTimestamp() }));
  }
  await batch.commit();
}

/**
 * Clôture d'une intervention (technicien ou personnel) : dans le MÊME lot, l'intervention passe à « Réalisée »
 * et la suivante est planifiée (date + 1 an ou + 1 mois). Retourne la date de la suivante, ou null.
 */
export async function completeIntervention(i: Intervention, c: Contract, notes: string, uid: string): Promise<string | null> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  const today = todayIso();
  batch.update(doc(db, "maintenanceInterventions", i.id), { status: "done", reportNotes: notes.trim().slice(0, 2000), doneAt: today, updatedAt: serverTimestamp() });
  const next = nextAfterClose(i, c);
  if (next) {
    batch.set(doc(collection(db, "maintenanceInterventions")), {
      contractId: c.id, technicianId: c.technicianId, plannedDate: next, status: "planned", reportNotes: "", doneAt: "", previousId: i.id,
      createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return next;
}

/** Corrige le rapport d'une intervention déjà clôturée (technicien affecté ou personnel). */
export async function updateInterventionReport(i: Intervention, notes: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, "maintenanceInterventions", i.id), { reportNotes: notes.trim().slice(0, 2000), updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Personnel : rouvre une intervention clôturée par erreur. L'intervention redevient « Prévue » et la suivante
 * créée automatiquement (si elle n'est pas encore traitée) est annulée, dans le même lot.
 */
export async function reopenIntervention(i: Intervention): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, "maintenanceInterventions", i.id), { status: "planned", doneAt: "", updatedAt: serverTimestamp() });
  const s = await getDocs(query(collection(db, "maintenanceInterventions"), where("previousId", "==", i.id), where("status", "==", "planned")));
  s.docs.forEach((d) => batch.update(d.ref, { status: "cancelled", updatedAt: serverTimestamp() }));
  await batch.commit();
}

export async function cancelIntervention(i: Intervention): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, "maintenanceInterventions", i.id), { status: "cancelled", updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function saveContractFinance(contractId: string, f: ContractFinance): Promise<void> {
  await setDoc(doc(getFirebase().db, "contractFinance", contractId), financeDoc(f));
}

/**
 * Administrateur : une échéance est encaissée. Dans le MÊME lot, les frais de maintenance de cette échéance
 * sont inscrits au grand livre (identifiant fixe c_<contrat>_<échéance> : impossible de les compter deux fois).
 */
export async function markInstallmentPaid(c: Contract, f: ContractFinance, index: number, uid: string): Promise<void> {
  const item = f.schedule[index];
  if (!item || item.paidAt) return;
  const { db } = getFirebase();
  const fees = await getFeeSettings();
  const percent = fees.percent;
  const schedule = f.schedule.map((s, k) => (k === index ? { ...s, paidAt: todayIso() } : s));
  const batch = writeBatch(db);
  batch.update(doc(db, "contractFinance", c.id), { schedule, updatedAt: serverTimestamp() });
  const ch = computeCharge(item.amount, 0, false, percent);
  if (ch.amount > 0 && fees.mode === "percent") {
    batch.set(doc(db, "maintenanceLedger", `c_${c.id}_${item.dueDate}`), {
      sourceType: "contract", sourceId: c.id, sourceName: `${c.clientName} — ${c.equipment}`.slice(0, 200), kind: "charge", date: todayIso(),
      ...ch, dueDate: item.dueDate, note: "Échéance de contrat encaissée", createdBy: uid, createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function deleteContract(c: Contract): Promise<void> {
  const { db } = getFirebase();
  const s = await getDocs(query(collection(db, "maintenanceInterventions"), where("contractId", "==", c.id)));
  const batch = writeBatch(db);
  s.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "maintenanceContracts", c.id));
  await batch.commit();
  await deleteDoc(doc(db, "contractFinance", c.id)).catch(() => undefined);
}

