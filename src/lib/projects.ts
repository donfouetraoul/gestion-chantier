import type { Role } from "@/types/user";

export const STATUSES = ["draft", "planned", "in_progress", "suspended", "done", "invoiced"] as const;
export type ProjectStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Brouillon", planned: "Planifié", in_progress: "En cours", suspended: "Suspendu", done: "Terminé", invoiced: "Facturé",
};

export const STATUS_STYLES: Record<ProjectStatus, string> = {
  draft: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  planned: "bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100",
  in_progress: "bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100",
  suspended: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  done: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
  invoiced: "bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100",
};

export interface ProjectData {
  name: string;
  clientId: string;
  clientName: string;
  street: string;
  zip: string;
  city: string;
  status: ProjectStatus;
  startDate: string; // AAAA-MM-JJ ou ""
  plannedEndDate: string;
  actualEndDate: string;
  materialIncluded: boolean;
  notes: string;
  memberIds: string[];
}

export interface Project extends ProjectData {
  id: string;
  managerIds: string[];
  progress: number;
  archived: boolean;
}

export function emptyProject(): ProjectData {
  return {
    name: "", clientId: "", clientName: "", street: "", zip: "", city: "", status: "draft",
    startDate: "", plannedEndDate: "", actualEndDate: "", materialIncluded: true, notes: "", memberIds: [],
  };
}

// ------------------------------------------------------------------ dates

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Date locale du jour au format AAAA-MM-JJ. */
export function todayIso(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

export function formatDateFr(s: string): string {
  return isIsoDate(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—";
}

// -------------------------------------------------------------- statuts

/** Transitions autorisées. « Facturé » (entrée et sortie) est réservé à l'administrateur (cf. règles Firestore). */
const FLOW: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["planned", "in_progress"],
  planned: ["in_progress", "suspended", "draft"],
  in_progress: ["done", "suspended"],
  suspended: ["in_progress", "planned"],
  done: ["invoiced", "in_progress"],
  invoiced: ["done"],
};

export function allowedTransitions(from: ProjectStatus, role: Role): ProjectStatus[] {
  if (role === "worker") return [];
  return FLOW[from].filter((to) => role === "admin" || role === "superadmin" || (to !== "invoiced" && from !== "invoiced"));
}

/** Champs à mettre à jour lors d'un changement de statut (dates automatiques). */
export function applyStatusChange(
  p: Pick<ProjectData, "status" | "startDate" | "actualEndDate">, to: ProjectStatus, today: string,
): Pick<ProjectData, "status" | "startDate" | "actualEndDate"> {
  const patch = { status: to, startDate: p.startDate, actualEndDate: p.actualEndDate };
  if (to === "in_progress" && !patch.startDate) patch.startDate = today;
  if ((to === "done" || to === "invoiced") && !patch.actualEndDate) patch.actualEndDate = today;
  if (to !== "done" && to !== "invoiced") patch.actualEndDate = ""; // réouverture / suspension : plus de fin réelle
  return patch;
}

/** En retard : fin prévue dépassée alors que le chantier n'est ni terminé ni facturé. */
export function isLate(p: Pick<ProjectData, "status" | "plannedEndDate">, today: string): boolean {
  return (
    isIsoDate(p.plannedEndDate) && p.plannedEndDate < today &&
    (p.status === "planned" || p.status === "in_progress" || p.status === "suspended")
  );
}

// ----------------------------------------------------------- validation

export type ProjectErrors = Partial<Record<"name" | "clientId" | "startDate" | "plannedEndDate" | "actualEndDate" | "notes", string>>;

export function validateProject(d: ProjectData): ProjectErrors {
  const e: ProjectErrors = {};
  if (!d.name.trim()) e.name = "Le nom du projet est obligatoire.";
  else if (d.name.trim().length > 120) e.name = "120 caractères maximum.";
  if (!d.clientId) e.clientId = "Choisissez un client.";
  for (const k of ["startDate", "plannedEndDate", "actualEndDate"] as const) {
    if (d[k] && !isIsoDate(d[k])) e[k] = "Date invalide.";
  }
  if (!e.startDate && !e.plannedEndDate && d.startDate && d.plannedEndDate && d.plannedEndDate < d.startDate) {
    e.plannedEndDate = "La fin prévue précède le début.";
  }
  if (!e.startDate && !e.actualEndDate && d.startDate && d.actualEndDate && d.actualEndDate < d.startDate) {
    e.actualEndDate = "La fin réelle précède le début.";
  }
  if (d.notes.length > 2000) e.notes = "2000 caractères maximum.";
  return e;
}

/** Ne garde QUE les champs de ProjectData (les règles Firestore refusent tout champ inconnu) et nettoie les textes. */
export function normalizeProject(d: ProjectData): ProjectData {
  const t = (v: string) => v.trim();
  return {
    name: t(d.name), clientId: d.clientId, clientName: d.clientName,
    street: t(d.street), zip: t(d.zip), city: t(d.city), status: d.status,
    startDate: d.startDate, plannedEndDate: d.plannedEndDate, actualEndDate: d.actualEndDate,
    materialIncluded: d.materialIncluded, notes: d.notes.trim(), memberIds: [...new Set(d.memberIds)],
  };
}

export function duplicateProjectName(name: string): string {
  return `${name.replace(/ \(copie\)$/, "")} (copie)`;
}

// -------------------------------------------------------------- filtres

export interface ProjectFilter {
  query: string;
  status: ProjectStatus | "all";
  showArchived: boolean;
}

export function filterProjects(list: Project[], f: ProjectFilter): Project[] {
  const q = f.query.trim().toLowerCase();
  return list
    .filter((p) => f.showArchived || !p.archived)
    .filter((p) => f.status === "all" || p.status === f.status)
    .filter((p) => !q || [p.name, p.clientName, p.city, p.street].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => (b.startDate || "9999").localeCompare(a.startDate || "9999") || a.name.localeCompare(b.name, "fr"));
}

// -------------------------------------------------------------- finance

export interface Installment {
  dueDate: string;
  amount: number; // centimes
  paid: boolean;
}

export interface ProjectFinance {
  billedAmount: number; // centimes, TTC
  depositAmount: number;
  materialAmount: number; // centimes TTC : part « matériel fourni » comprise dans le montant facturé (0 si aucune)
  installments: Installment[];
}

export const emptyFinance = (): ProjectFinance => ({ billedAmount: 0, depositAmount: 0, materialAmount: 0, installments: [] });

export function validateFinance(f: ProjectFinance): string | null {
  if (f.depositAmount > f.billedAmount) return "L'acompte dépasse le montant facturé.";
  if (f.materialAmount < 0 || f.materialAmount > f.billedAmount) return "Le matériel dépasse le montant facturé.";
  for (const i of f.installments) {
    if (!isIsoDate(i.dueDate)) return "Chaque échéance doit avoir une date valide.";
    if (!(i.amount > 0)) return "Chaque échéance doit avoir un montant supérieur à 0.";
  }
  const scheduled = f.depositAmount + f.installments.reduce((s, i) => s + i.amount, 0);
  if (scheduled > f.billedAmount) return "L'acompte et les échéances dépassent le montant facturé.";
  return null;
}

export function financeSummary(f: ProjectFinance) {
  const installmentsTotal = f.installments.reduce((s, i) => s + i.amount, 0);
  const paidInstallments = f.installments.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0);
  const received = f.depositAmount + paidInstallments; // l'acompte est encaissé à la commande
  return {
    received,
    outstanding: f.billedAmount - received,
    unscheduled: f.billedAmount - f.depositAmount - installmentsTotal,
  };
}
