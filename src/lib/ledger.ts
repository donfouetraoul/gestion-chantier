import { maintenanceBase, maintenanceFee } from "@/lib/maintenance";

/**
 * Grand livre « Maintenance Application » (montants en centimes TTC, journal en ajout seulement).
 * Positif = frais dus ; négatif = annulation ou règlement reçu.
 */
export type LedgerKind = "charge" | "reversal" | "adjustment" | "payment";
export type LedgerSource = "project" | "contract" | "account";

export const KIND_LABELS: Record<LedgerKind, string> = { charge: "Frais calculés", reversal: "Annulation", adjustment: "Recalcul", payment: "Règlement" };
export const DEFAULT_PERCENT = 2;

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
    e.date, KIND_LABELS[e.kind], e.sourceType === "project" ? "Projet" : e.sourceType === "contract" ? "Contrat" : "Compte", e.sourceName,
    e.kind === "payment" ? "" : eur(e.billedAmount), e.kind === "payment" ? "" : eur(e.materialAmount), e.kind === "payment" ? "" : eur(e.baseAmount),
    e.kind === "payment" ? "" : String(e.percent).replace(".", ","), eur(e.amount), e.note,
  ]);
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}
