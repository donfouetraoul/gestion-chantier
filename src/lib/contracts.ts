import { isIsoDate } from "@/lib/projects";

/** Contrats d'entretien (Phase 9). Montants en centimes TTC, dates AAAA-MM-JJ. */
export type Frequency = "annual" | "monthly";
export type PaymentMode = "annual" | "monthly" | "schedule";
export type ContractStatus = "active" | "ended";
export type InterventionStatus = "planned" | "done" | "cancelled";

export const FREQUENCY_LABELS: Record<Frequency, string> = { annual: "Annuelle", monthly: "Mensuelle" };
export const PAYMENT_LABELS: Record<PaymentMode, string> = { annual: "Paiement annuel", monthly: "Paiement mensuel (12 fois)", schedule: "Échéancier personnalisé" };
export const STATUS_LABELS: Record<ContractStatus, string> = { active: "En cours", ended: "Terminé" };
export const INTERVENTION_LABELS: Record<InterventionStatus, string> = { planned: "Prévue", done: "Réalisée", cancelled: "Annulée" };

export interface ContractData {
  clientId: string;
  clientName: string;
  address: string;
  equipment: string;
  technicianId: string; // "" = non affecté
  technicianName: string;
  frequency: Frequency;
  firstDate: string; // date de la première intervention
  notes: string;
}
export interface Contract extends ContractData {
  id: string;
  status: ContractStatus;
  archived: boolean;
}

export interface Intervention {
  id: string;
  contractId: string;
  technicianId: string;
  plannedDate: string;
  status: InterventionStatus;
  reportNotes: string;
  doneAt: string;
  previousId: string;
}

export interface ScheduleItem { dueDate: string; amount: number; paidAt: string }
export interface ContractFinance { annualPrice: number; paymentMode: PaymentMode; schedule: ScheduleItem[] }

export const emptyContract = (): ContractData => ({
  clientId: "", clientName: "", address: "", equipment: "", technicianId: "", technicianName: "", frequency: "annual", firstDate: "", notes: "",
});
export const emptyContractFinance = (): ContractFinance => ({ annualPrice: 0, paymentMode: "annual", schedule: [] });

// -------------------------------------------------------------- dates

/** Ajoute n mois ; le jour est ramené à la fin du mois si besoin (31 janvier + 1 mois = 28/29 février). */
export function addMonths(date: string, n: number): string {
  if (!isIsoDate(date)) return "";
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${String(ny).padStart(4, "0")}-${String(nm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** +1 an ou +1 mois. */
export function addPeriod(date: string, freq: Frequency): string {
  return addMonths(date, freq === "annual" ? 12 : 1);
}

// -------------------------------------------------------------- validation

export type ContractErrors = Partial<Record<"clientId" | "equipment" | "address" | "firstDate" | "notes", string>>;

export function validateContract(d: ContractData): ContractErrors {
  const e: ContractErrors = {};
  if (!d.clientId) e.clientId = "Choisissez un client.";
  if (!d.equipment.trim()) e.equipment = "L'équipement est obligatoire.";
  else if (d.equipment.trim().length > 120) e.equipment = "120 caractères maximum.";
  if (d.address.trim().length > 200) e.address = "200 caractères maximum.";
  if (!isIsoDate(d.firstDate)) e.firstDate = "Date de la première intervention obligatoire.";
  if (d.notes.length > 2000) e.notes = "2000 caractères maximum.";
  return e;
}

export function normalizeContract(d: ContractData): ContractData {
  return {
    ...d, equipment: d.equipment.trim(), address: d.address.trim(), notes: d.notes.trim(),
    technicianName: d.technicianId ? d.technicianName : "",
  };
}

/** Échéancier : annuel = 1 ligne ; mensuel = 12 lignes (le reste de la division va sur la 1re) ; personnalisé = tel que saisi. */
export function buildSchedule(price: number, mode: PaymentMode, firstDate: string, custom: ScheduleItem[] = []): ScheduleItem[] {
  if (mode === "schedule") return custom.map((s) => ({ ...s })).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  if (!isIsoDate(firstDate)) return [];
  if (mode === "annual") return [{ dueDate: firstDate, amount: price, paidAt: "" }];
  const base = Math.floor(price / 12);
  const rest = price - base * 12;
  const out: ScheduleItem[] = [];
  for (let i = 0; i < 12; i++) out.push({ dueDate: addMonths(firstDate, i), amount: i === 0 ? base + rest : base, paidAt: "" });
  return out;
}

export function validateContractFinance(f: ContractFinance): string | null {
  if (!Number.isInteger(f.annualPrice) || f.annualPrice < 0) return "Prix annuel invalide.";
  for (const s of f.schedule) {
    if (!isIsoDate(s.dueDate)) return "Chaque échéance doit avoir une date valide.";
    if (!Number.isInteger(s.amount) || s.amount <= 0) return "Chaque échéance doit avoir un montant positif.";
  }
  if (f.paymentMode === "schedule" && f.schedule.length === 0) return "Ajoutez au moins une échéance.";
  const total = f.schedule.reduce((a, s) => a + s.amount, 0);
  if (f.schedule.length > 0 && total !== f.annualPrice) return "Le total des échéances doit être égal au prix annuel.";
  return null;
}

export function scheduleSummary(schedule: ScheduleItem[]) {
  const total = schedule.reduce((a, s) => a + s.amount, 0);
  const paid = schedule.filter((s) => s.paidAt).reduce((a, s) => a + s.amount, 0);
  return { total, paid, remaining: total - paid };
}

// -------------------------------------------------------------- interventions

/** Prochaine intervention prévue d'un contrat (la plus proche). */
export function nextIntervention(list: Intervention[], contractId: string): Intervention | null {
  return list.filter((i) => i.contractId === contractId && i.status === "planned").sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))[0] ?? null;
}

export function isOverdue(i: Pick<Intervention, "status" | "plannedDate">, today: string): boolean {
  return i.status === "planned" && i.plannedDate < today;
}

/** Interventions prévues, de la plus proche à la plus lointaine. */
export function plannedList(list: Intervention[]): Intervention[] {
  return list.filter((i) => i.status === "planned").sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));
}

/** Historique d'un contrat, du plus récent au plus ancien. */
export function historyOf(list: Intervention[], contractId: string): Intervention[] {
  return list.filter((i) => i.contractId === contractId).sort((a, b) => b.plannedDate.localeCompare(a.plannedDate));
}

/** Clôture d'une intervention : la suivante est planifiée (date + 1 an / 1 mois) sauf si le contrat est terminé ou archivé. */
export function nextAfterClose(i: Pick<Intervention, "plannedDate">, c: Pick<Contract, "frequency" | "status" | "archived">): string | null {
  if (c.status !== "active" || c.archived) return null;
  return addPeriod(i.plannedDate, c.frequency) || null;
}
