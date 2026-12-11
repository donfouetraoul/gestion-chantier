import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where, writeBatch, type DocumentData, type Unsubscribe } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import {
  DEFAULT_FEE_SETTINGS, DEFAULT_PERCENT, computeCharge, flatDate, flatEntryId, flatLabel, missingPeriods, parseFeeSettings, sourceBalance,
  type FeeMode, type FeeSettings, type LedgerEntry, type LedgerKind,
} from "@/lib/ledger";
import { todayIso, type Project, type ProjectData } from "@/lib/projects";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : 0);

function parseEntry(id: string, d: DocumentData): LedgerEntry {
  return {
    id, sourceType: d.sourceType === "contract" || d.sourceType === "account" ? d.sourceType : "project", sourceId: str(d.sourceId), sourceName: str(d.sourceName),
    kind: (["charge", "reversal", "adjustment", "payment"].includes(d.kind) ? d.kind : "charge") as LedgerKind, date: str(d.date),
    billedAmount: num(d.billedAmount), materialAmount: num(d.materialAmount), baseAmount: num(d.baseAmount), percent: num(d.percent), amount: num(d.amount),
    note: str(d.note), dueDate: str(d.dueDate) || undefined, createdAt: d.createdAt?.toMillis?.() ?? 0,
  };
}

export function watchLedger(cb: (e: LedgerEntry[]) => void): Unsubscribe {
  return onSnapshot(query(collection(getFirebase().db, "maintenanceLedger")), (s) => cb(s.docs.map((d) => parseEntry(d.id, d.data()))));
}

export function watchFeeSettings(cb: (s: FeeSettings) => void): Unsubscribe {
  return onSnapshot(doc(getFirebase().db, "settings", "app"), (s) => cb(parseFeeSettings(s.data())), () => cb(DEFAULT_FEE_SETTINGS));
}

export function watchPercent(cb: (p: number) => void): Unsubscribe {
  return watchFeeSettings((s) => cb(s.percent));
}

export async function getFeeSettings(): Promise<FeeSettings> {
  const s = await getDoc(doc(getFirebase().db, "settings", "app"));
  return parseFeeSettings(s.data());
}

export async function getPercent(): Promise<number> {
  return (await getFeeSettings()).percent;
}

/** Super admin : change le pourcentage (s'applique aux prochains calculs ; l'historique n'est pas modifié). */
export async function setPercent(percent: number): Promise<void> {
  await updateFeeSettings({ mode: "percent", percent });
}

/** Super admin : mode de facturation (pourcentage / forfait mensuel / annuel). Les écritures passées ne changent pas. */
export async function updateFeeSettings(patch: { mode?: FeeMode; percent?: number; flatAmount?: number; start?: string }): Promise<void> {
  const { db } = getFirebase();
  const data: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.mode !== undefined) data.feeMode = patch.mode;
  if (patch.percent !== undefined) data.maintenancePercent = patch.percent;
  if (patch.flatAmount !== undefined) data.feeFlatAmount = patch.flatAmount;
  if (patch.start !== undefined) data.feeStart = patch.start;
  await setDoc(doc(db, "settings", "app"), data, { merge: true });
}

/**
 * Forfait : inscrit au journal chaque période due et pas encore facturée (identifiant fixe f_<période> : jamais en double).
 * Renvoie le nombre de périodes ajoutées. Appelé à l'ouverture des Paramètres.
 */
export async function generateFlatCharges(s: FeeSettings, entries: LedgerEntry[], today: string, uid: string): Promise<number> {
  const periods = missingPeriods(s.mode, s.start, today, entries);
  if (periods.length === 0 || s.flatAmount <= 0) return 0;
  const { db } = getFirebase();
  const batch = writeBatch(db);
  for (const period of periods) {
    batch.set(doc(db, "maintenanceLedger", flatEntryId(period)), {
      sourceType: "account", sourceId: "forfait", sourceName: flatLabel(s.mode), kind: "charge", date: flatDate(period), dueDate: period,
      billedAmount: 0, materialAmount: 0, baseAmount: 0, percent: 0, amount: s.flatAmount,
      note: `${flatLabel(s.mode)} ${period}`, createdBy: uid, createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return periods.length;
}

async function financeOf(projectId: string) {
  const s = await getDoc(doc(getFirebase().db, "projectFinance", projectId));
  return { billed: num(s.get("billedAmount")), material: num(s.get("materialAmount")), exists: s.exists() };
}

async function projectBalance(projectId: string): Promise<number> {
  const s = await getDocs(query(collection(getFirebase().db, "maintenanceLedger"), where("sourceId", "==", projectId)));
  return sourceBalance(s.docs.map((d) => parseEntry(d.id, d.data())), "project", projectId);
}

/**
 * Changement de statut d'un projet. Le journal des frais est mis à jour dans le MÊME lot d'écriture :
 *  - passage à « Facturé » : frais = (TTC facturé − matériel si inclus) × pourcentage ;
 *  - sortie de « Facturé » : annulation du solde de ce projet.
 */
export async function changeProjectStatus(p: Project, patch: Pick<ProjectData, "status" | "startDate" | "actualEndDate">, uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, "projects", p.id), { ...patch, updatedAt: serverTimestamp() });
  const base = { sourceType: "project", sourceId: p.id, sourceName: p.name, date: todayIso(), createdBy: uid, createdAt: serverTimestamp() };
  if (patch.status === "invoiced" && p.status !== "invoiced") {
    const [fin, fees] = await Promise.all([financeOf(p.id), getFeeSettings()]);
    const percent = fees.percent;
    if (fin.exists && fees.mode === "percent") {
      const c = computeCharge(fin.billed, fin.material, p.materialIncluded, percent);
      if (c.amount > 0) batch.set(doc(collection(db, "maintenanceLedger")), { ...base, kind: "charge", ...c, note: "Projet facturé" });
    }
  } else if (p.status === "invoiced" && patch.status !== "invoiced") {
    const balance = await projectBalance(p.id);
    if (balance !== 0) batch.set(doc(collection(db, "maintenanceLedger")), {
      ...base, kind: "reversal", billedAmount: 0, materialAmount: 0, baseAmount: 0, percent: 0, amount: -balance, note: "Projet n'est plus facturé",
    });
  }
  await batch.commit();
}

/** Super admin : recalcule un projet facturé avec les montants et le pourcentage ACTUELS ; ajoute l'écart au journal. */
export async function recalculateProject(p: Project, uid: string): Promise<number> {
  const [fin, percent, balance] = await Promise.all([financeOf(p.id), getPercent(), projectBalance(p.id)]);
  const c = computeCharge(fin.billed, fin.material, p.materialIncluded, percent);
  const delta = c.amount - balance;
  if (delta === 0) return 0;
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(collection(db, "maintenanceLedger")), {
    sourceType: "project", sourceId: p.id, sourceName: p.name, kind: "adjustment", date: todayIso(), ...c, amount: delta,
    note: `Recalcul à ${percent} %`, createdBy: uid, createdAt: serverTimestamp(),
  });
  await batch.commit();
  return delta;
}

/** Super admin : enregistre un règlement reçu (montant positif saisi, stocké en négatif). */
export async function recordPayment(cents: number, note: string, uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(collection(db, "maintenanceLedger")), {
    sourceType: "account", sourceId: "maintenance", sourceName: "Maintenance Application", kind: "payment", date: todayIso(),
    amount: -cents, note: note.trim().slice(0, 300), createdBy: uid, createdAt: serverTimestamp(),
  });
  await batch.commit();
}
