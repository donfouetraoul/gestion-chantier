import { maintenanceBase, maintenanceFee } from "@/lib/maintenance";

/**
 * Grand livre « Maintenance Application » (montants en centimes TTC, journal en ajout seulement).
 * Positif = frais dus ; négatif = annulation ou règlement reçu.
 */
export type LedgerKind = "charge" | "reversal" | "adjustment" | "payment";
export type LedgerSource = "project" | "contract" | "account";

export const KIND_LABELS: Record<LedgerKind, string> = { charge: "Frais calculés", reversal: "Annulation", adjustment: "Recalcul", payment: "Règlement" };
export const DEFAULT_PERCENT = 2;

/** Mode de facturation des frais : pourcentage des projets/contrats, ou forfait mensuel / annuel. */
export type FeeMode = "percent" | "monthly" | "annual";
export const FEE_MODE_LABELS: Record<FeeMode, string> = { percent: "Pourcentage", monthly: "Forfait mensuel", annual: "Forfait annuel" };

export interface FeeSettings {
  mode: FeeMode;
  percent: number;
  flatAmount: number; // centimes TTC par période (forfait)
  start: string; // première période facturée : AAAA-MM
}
export const DEFAULT_FEE_SETTINGS: FeeSettings = { mode: "percent", percent: DEFAULT_PERCENT, flatAmount: 0, start: "" };

export function parseFeeSettings(d: Record<string, unknown> | undefined): FeeSettings {
  const mode = d?.feeMode === "monthly" || d?.feeMode === "annual" ? d.feeMode : "percent";
  return {
    mode,
    percent: typeof d?.maintenancePercent === "number" ? d.maintenancePercent : DEFAULT_PERCENT,
    flatAmount: typeof d?.feeFlatAmount === "number" && d.feeFlatAmount >= 0 ? d.feeFlatAmount : 0,
    start: typeof d?.feeStart === "string" && /^\d{4}-\d{2}$/.test(d.feeStart) ? d.feeStart : "",
  };
}

export function isFlat(mode: FeeMode): boolean { return mode === "monthly" || mode === "annual"; }

/** Périodes à facturer de `start` (AAAA-MM) jusqu'à `today` (AAAA-MM-JJ) : « AAAA-MM » (mensuel) ou « AAAA » (annuel). Max 120. */
export function duePeriods(mode: FeeMode, start: string, today: string): string[] {
  if (!isFlat(mode) || !/^\d{4}-\d{2}$/.test(start)) return [];
  const out: string[] = [];
  const sy = Number(start.slice(0, 4));
  const ty = Number(today.slice(0, 4));
  const tm = Number(today.slice(5, 7));
  if (mode === "annual") {
    for (let y = sy; y <= ty && out.length < 120; y++) out.push(String(y));
    return out;
  }
  let y = sy;
  let m = Number(start.slice(5, 7));
  while ((y < ty || (y === ty && m <= tm)) && out.length < 120) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/** Périodes dues et pas encore inscrites au journal. */
export function missingPeriods(mode: FeeMode, start: string, today: string, entries: Pick<LedgerEntryLike, "sourceId" | "dueDate">[]): string[] {
  const have = new Set(entries.filter((e) => e.sourceId === "forfait").map((e) => e.dueDate));
  return duePeriods(mode, start, today).filter((p) => !have.has(p));
}
interface LedgerEntryLike { sourceId: string; dueDate?: string }

export const flatEntryId = (period: string) => `f_${period}`;
export const flatDate = (period: string) => (period.length === 4 ? `${period}-01-01` : `${period}-01`);
export const flatLabel = (mode: FeeMode) => (mode === "monthly" ? "Forfait mensuel" : "Forfait annuel");

export interface LedgerEntry {
  id: string;
  sourceType: LedgerSource;
  sourceId: string;
  sourceName: string;
  kind: LedgerKind;
  date: string;
  billedAmount: number;
  materialAmount: number;
  baseAmount: number;
  percent: number;
  amount: number;
  note: string;
  dueDate?: string; // période d'un forfait (AAAA-MM ou AAAA)
  createdAt: number; // millisecondes (tri)
}

/** Détail d'un calcul : base = TTC − matériel (si inclus), frais = base × pourcentage. */
export function computeCharge(billed: number, material: number, materialIncluded: boolean, percent: number) {
  const materialExcluded = materialIncluded ? Math.min(Math.max(material, 0), billed) : 0;
  return {
    billedAmount: billed,
    materialAmount: materialExcluded,
    baseAmount: maintenanceBase(billed, material, materialIncluded),
    percent,
    amount: maintenanceFee(billed, material, materialIncluded, percent),
  };
}

/** « 2 », « 2,5 », « 2.25 % » → nombre entre 0 et 100 (2 décimales max) ; null si invalide. */
export function parsePercent(input: string): number | null {
  const s = input.replace(/[%\s]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n >= 0 && n <= 100 ? n : null;
}

const sum = (xs: LedgerEntry[]) => xs.reduce((s, e) => s + e.amount, 0);

/** Frais restant dus pour un projet / contrat (charges + annulations + recalculs). */
export function sourceBalance(entries: LedgerEntry[], sourceType: LedgerSource, sourceId: string): number {
  return sum(entries.filter((e) => e.sourceType === sourceType && e.sourceId === sourceId));
}

export function totals(entries: LedgerEntry[]) {
  const accrued = sum(entries.filter((e) => e.kind !== "payment"));
  const paid = -sum(entries.filter((e) => e.kind === "payment"));
  return { accrued, paid, due: accrued - paid };
}

export interface SourceRow { sourceType: LedgerSource; sourceId: string; sourceName: string; amount: number; lastDate: string }

/** Une ligne par projet / contrat (hors règlements), triée par nom. */
export function bySource(entries: LedgerEntry[]): SourceRow[] {
  const map = new Map<string, SourceRow>();
  for (const e of entries) {
    if (e.kind === "payment") continue;
    const key = `${e.sourceType}:${e.sourceId}`;
    const row = map.get(key) ?? { sourceType: e.sourceType, sourceId: e.sourceId, sourceName: e.sourceName, amount: 0, lastDate: "" };
    row.amount += e.amount;
    if (e.date >= row.lastDate) { row.lastDate = e.date; if (e.sourceName) row.sourceName = e.sourceName; }
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => a.sourceName.localeCompare(b.sourceName, "fr"));
}

/** Écart à ajouter pour que le solde d'une source égale les frais attendus avec les montants / le pourcentage actuels. */
export function adjustmentNeeded(balance: number, expectedFee: number): number {
  return expectedFee - balance;
}

/** Historique : plus récent d'abord. */
export function history(entries: LedgerEntry[], filter?: { sourceType: LedgerSource; sourceId: string }): LedgerEntry[] {
  return entries
    .filter((e) => !filter || (e.sourceType === filter.sourceType && e.sourceId === filter.sourceId))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function ledgerToCsv(entries: LedgerEntry[]): string {
  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const head = ["Date", "Type", "Source", "Nom", "TTC facturé (€)", "Matériel exclu (€)", "Base (€)", "Taux (%)", "Montant (€)", "Note"];
  const rows = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt).map((e) => [
    e.date, KIND_LABELS[e.kind], e.sourceType === "project" ? "Projet" : e.sourceType === "contract" ? "Contrat" : e.sourceId === "forfait" ? "Forfait" : "Compte", e.sourceName,
    e.kind === "payment" ? "" : eur(e.billedAmount), e.kind === "payment" ? "" : eur(e.materialAmount), e.kind === "payment" ? "" : eur(e.baseAmount),
    e.kind === "payment" ? "" : String(e.percent).replace(".", ","), eur(e.amount), e.note,
  ]);
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}
