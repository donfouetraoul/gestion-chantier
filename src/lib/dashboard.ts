import type { Transaction } from "@/lib/finance";
import type { ProjectResult } from "@/lib/finance";
import type { Task } from "@/lib/tasks";

/** Logique pure du tableau de bord (Phase 11). Montants en centimes TTC, dates AAAA-MM-JJ. */

export const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export interface Point { label: string; income: number; expense: number }

/** 12 mois d'une année : revenus et dépenses saisis (écritures de la page Finances). */
export function monthlySeries(txs: Pick<Transaction, "type" | "amount" | "date">[], year: number): Point[] {
  const out: Point[] = MONTHS_SHORT.map((label) => ({ label, income: 0, expense: 0 }));
  for (const t of txs) {
    if (!t.date.startsWith(`${year}-`)) continue;
    const m = Number(t.date.slice(5, 7)) - 1;
    if (m < 0 || m > 11) continue;
    if (t.type === "income") out[m].income += t.amount;
    else out[m].expense += t.amount;
  }
  return out;
}

/** Une ligne par année (de la plus ancienne à la plus récente). */
export function yearlySeries(txs: Pick<Transaction, "type" | "amount" | "date">[]): Point[] {
  const by = new Map<string, Point>();
  for (const t of txs) {
    const y = t.date.slice(0, 4);
    if (!/^\d{4}$/.test(y)) continue;
    const p = by.get(y) ?? { label: y, income: 0, expense: 0 };
    if (t.type === "income") p.income += t.amount; else p.expense += t.amount;
    by.set(y, p);
  }
  return [...by.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** Années proposées (récentes d'abord), toujours avec l'année en cours. */
export function yearsOf(txs: Pick<Transaction, "date">[], currentYear: number): number[] {
  const s = new Set<number>([currentYear]);
  for (const t of txs) { const y = Number(t.date.slice(0, 4)); if (y > 2000 && y < 2200) s.add(y); }
  return [...s].sort((a, b) => b - a);
}

export function taskCounts(tasks: Pick<Task, "status" | "dueDate">[], today: string) {
  const c = { total: tasks.length, todo: 0, inProgress: 0, blocked: 0, done: 0, late: 0 };
  for (const t of tasks) {
    if (t.status === "todo") c.todo++;
    else if (t.status === "in_progress") c.inProgress++;
    else if (t.status === "blocked") c.blocked++;
    else c.done++;
    if (t.status !== "done" && t.dueDate !== "" && t.dueDate < today) c.late++;
  }
  return c;
}

export function statusCounts<S extends string>(items: { status: S; archived?: boolean }[], order: readonly S[]): { status: S; count: number }[] {
  const live = items.filter((i) => !i.archived);
  return order.map((status) => ({ status, count: live.filter((i) => i.status === status).length }));
}

/** Répartition des coûts engagés (matériaux / main d'œuvre / autres). */
export function costBreakdown(r: Pick<ProjectResult, "materialCost" | "laborCost" | "otherCost">) {
  return [
    { label: "Matériaux", value: r.materialCost },
    { label: "Main d'œuvre", value: r.laborCost },
    { label: "Autres", value: r.otherCost },
  ];
}

/** Montant compact pour les axes : 1 200 € → « 1,2 k€ ». */
export function compactEuros(cents: number): string {
  const e = Math.abs(cents) / 100;
  const sign = cents < 0 ? "−" : "";
  if (e >= 1_000_000) return `${sign}${(e / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M€`;
  if (e >= 1000) return `${sign}${(e / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k€`;
  return `${sign}${Math.round(e).toLocaleString("fr-FR")} €`;
}

/** Plus grande valeur d'axe « ronde » (1, 2, 2,5, 5 × 10^n) ≥ max, pour des graduations lisibles. */
export function niceMax(max: number): number {
  if (max <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= max) return m * exp;
  return 10 * exp;
}
