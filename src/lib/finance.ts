import { isIsoDate, financeSummary, type Project, type ProjectFinance } from "@/lib/projects";
import { summarizeLines, type ProjectExternalLine } from "@/lib/externals";
import { parseAmountCents } from "@/lib/money";

/**
 * Finance (Phase 7). Tous les montants sont en centimes et TTC (la TVA n'est pas séparée).
 *  - CA = montant facturé TTC du projet ;
 *  - coûts engagés = dépenses saisies + rémunérations TTC prévues de l'équipe externe ;
 *  - marge réelle = CA − coûts engagés ; rentabilité = marge / CA.
 */
export type TxType = "income" | "expense";
export type TxCategory = "material" | "labor" | "transport" | "tools" | "other" | "payment";

export const EXPENSE_CATEGORIES: { id: TxCategory; label: string }[] = [
  { id: "material", label: "Matériaux" }, { id: "labor", label: "Main d'œuvre" }, { id: "transport", label: "Déplacement" },
  { id: "tools", label: "Outillage" }, { id: "other", label: "Autre" },
];
export const INCOME_CATEGORIES: { id: TxCategory; label: string }[] = [
  { id: "payment", label: "Encaissement complémentaire" }, { id: "other", label: "Autre revenu" },
];
export const categoryLabel = (c: string): string => [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].find((x) => x.id === c)?.label ?? c;

export interface Transaction {
  id: string;
  projectId: string; // "" = dépense générale
  type: TxType;
  category: TxCategory;
  amount: number;
  date: string;
  label: string;
}
export type TransactionDraft = Omit<Transaction, "id" | "amount"> & { amount: string };

export const emptyTransaction = (type: TxType, projectId = "", today = ""): TransactionDraft => ({
  projectId, type, category: type === "income" ? "payment" : "material", amount: "", date: today, label: "",
});

/** Retourne le message d'erreur, ou null ; `cents` est le montant converti. */
export function validateTransaction(d: TransactionDraft): { error: string | null; cents: number } {
  const cents = parseAmountCents(d.amount) ?? 0;
  const fail = (error: string) => ({ error, cents });
  if (parseAmountCents(d.amount) === null || cents <= 0) return fail("Montant invalide (exemple : 1 200,50) : il doit être supérieur à 0.");
  if (!isIsoDate(d.date)) return fail("Date invalide.");
  if (d.label.length > 120) return fail("Libellé trop long (120 caractères maximum).");
  if (d.type === "income" && !d.projectId) return fail("Choisissez le projet concerné par ce revenu.");
  const allowed = (d.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => c.id);
  if (!allowed.includes(d.category)) return fail("Catégorie invalide.");
  return { error: null, cents };
}

export interface ProjectResult {
  revenue: number; // CA TTC
  received: number; // encaissé (acompte + échéances payées + revenus complémentaires)
  outstanding: number; // reste à encaisser (≥ 0)
  materialCost: number; // dépenses matériaux + fournisseurs rattachés au projet
  laborCost: number; // main d'œuvre saisie + intervenants externes rattachés
  otherCost: number; // déplacements, outillage, autres
  committed: number; // coûts engagés = matériaux + main d'œuvre + autres
  paidOut: number; // déjà décaissé (dépenses saisies + rémunérations marquées payées)
  margin: number; // CA − coûts engagés
  marginPct: number | null; // null si CA = 0
  cashBalance: number; // encaissé − décaissé
  materialBudget: number; // matériel prévu dans le devis (si matériel inclus)
}

const sum = (xs: Transaction[]) => xs.reduce((s, t) => s + t.amount, 0);

export function projectResult(project: Pick<Project, "materialIncluded">, finance: ProjectFinance | undefined, lines: ProjectExternalLine[], txs: Transaction[]): ProjectResult {
  const expenses = txs.filter((t) => t.type === "expense");
  const incomes = txs.filter((t) => t.type === "income");
  const revenue = finance?.billedAmount ?? 0;
  const received = (finance ? financeSummary(finance).received : 0) + sum(incomes);
  const ls = summarizeLines(lines);
  const materialCost = sum(expenses.filter((t) => t.category === "material")) + ls.suppliers;
  const laborCost = sum(expenses.filter((t) => t.category === "labor")) + ls.workers;
  const otherCost = sum(expenses.filter((t) => t.category !== "material" && t.category !== "labor"));
  const committed = materialCost + laborCost + otherCost;
  const paidOut = sum(expenses) + ls.paid;
  const margin = revenue - committed;
  return {
    revenue, received, outstanding: Math.max(0, revenue - received), materialCost, laborCost, otherCost, committed, paidOut, margin,
    marginPct: revenue > 0 ? Math.round((margin / revenue) * 1000) / 10 : null,
    cashBalance: received - paidOut,
    materialBudget: project.materialIncluded ? finance?.materialAmount ?? 0 : 0,
  };
}

/** Totaux de plusieurs projets (marge globale recalculée, pas moyennée). */
export function sumResults(rs: ProjectResult[]): ProjectResult {
  const t = rs.reduce((a, r) => ({
    revenue: a.revenue + r.revenue, received: a.received + r.received, outstanding: a.outstanding + r.outstanding,
    materialCost: a.materialCost + r.materialCost, laborCost: a.laborCost + r.laborCost, otherCost: a.otherCost + r.otherCost,
    committed: a.committed + r.committed, paidOut: a.paidOut + r.paidOut, cashBalance: a.cashBalance + r.cashBalance,
    materialBudget: a.materialBudget + r.materialBudget,
  }), { revenue: 0, received: 0, outstanding: 0, materialCost: 0, laborCost: 0, otherCost: 0, committed: 0, paidOut: 0, cashBalance: 0, materialBudget: 0 });
  const margin = t.revenue - t.committed;
  return { ...t, margin, marginPct: t.revenue > 0 ? Math.round((margin / t.revenue) * 1000) / 10 : null };
}

export function formatPct(p: number | null): string {
  return p === null ? "—" : `${p.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
}

/** Export CSV (séparateur « ; », décimale « , » : s'ouvre correctement dans Excel en français). */
export function transactionsToCsv(txs: Transaction[], projectName: (id: string) => string): string {
  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = ["Date", "Type", "Catégorie", "Projet", "Libellé", "Montant TTC (€)"];
  const rows = [...txs].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [
    t.date, t.type === "income" ? "Revenu" : "Dépense", categoryLabel(t.category), t.projectId ? projectName(t.projectId) : "Général", t.label,
    (t.amount / 100).toFixed(2).replace(".", ","),
  ]);
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}
