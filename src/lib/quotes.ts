import { formatAddress, type Client } from "@/lib/clients";
import { formatEuros } from "@/lib/users";
import type { Equipment } from "@/lib/catalog";
import { validateFinance, type Project, type ProjectFinance } from "@/lib/projects";
import type { Room } from "@/lib/rooms";

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "refused"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: "Brouillon", sent: "Envoyé", accepted: "Accepté", refused: "Refusé",
};
export const QUOTE_STATUS_STYLES: Record<QuoteStatus, string> = {
  draft: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  sent: "bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-100",
  accepted: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
  refused: "bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100",
};

export interface QuoteLine {
  id: string; // identifiant local stable (clé d'affichage)
  equipmentId: string; // "" = ligne libre
  name: string;
  unit: string;
  qty: number; // jusqu'à 2 décimales (ex. 12,5 m)
  unitCents: number; // prix unitaire TTC
}

export interface QuoteSection {
  id: string;
  roomId: string; // "" = section libre
  label: string;
  lines: QuoteLine[];
  labourLabel: string;
  labourCents: number; // main d'œuvre de la pièce, TTC
}

export interface QuoteClient {
  name: string; contactName: string; email: string; phone: string; address: string;
}

export interface Quote {
  id: string;
  number: string;
  projectId: string;
  projectName: string;
  clientId: string;
  client: QuoteClient;
  title: string;
  date: string; // AAAA-MM-JJ
  validityDays: number;
  status: QuoteStatus;
  sections: QuoteSection[];
  globalLabourLabel: string;
  globalLabourCents: number;
  notes: string;
  totalCents: number;
  appliedAt?: string; // date à laquelle le montant a été appliqué au projet (facturation)
  appliedCents?: number;
}

export type QuoteDraft = Omit<Quote, "id">;

const round = Math.round;

export function lineTotal(l: Pick<QuoteLine, "qty" | "unitCents">): number {
  return round(l.qty * l.unitCents);
}
export function sectionEquipmentTotal(s: QuoteSection): number {
  return s.lines.reduce((t, l) => t + lineTotal(l), 0);
}
export function sectionTotal(s: QuoteSection): number {
  return sectionEquipmentTotal(s) + s.labourCents;
}
export function quoteTotal(q: Pick<Quote, "sections" | "globalLabourCents">): number {
  return q.sections.reduce((t, s) => t + sectionTotal(s), 0) + q.globalLabourCents;
}
export function labourTotal(q: Pick<Quote, "sections" | "globalLabourCents">): number {
  return q.sections.reduce((t, s) => t + s.labourCents, 0) + q.globalLabourCents;
}
export function equipmentTotal(q: Pick<Quote, "sections">): number {
  return q.sections.reduce((t, s) => t + sectionEquipmentTotal(s), 0);
}

let seq = 0;
export function newId(): string {
  seq += 1;
  return `s${Date.now().toString(36)}${seq}${Math.random().toString(36).slice(2, 5)}`;
}

export function emptySection(label = "", roomId = ""): QuoteSection {
  return { id: newId(), roomId, label, lines: [], labourLabel: "Main d'œuvre", labourCents: 0 };
}

export function freeLine(): QuoteLine {
  return { id: newId(), equipmentId: "", name: "Ligne libre", unit: "pièce", qty: 1, unitCents: 0 };
}

export function lineFromEquipment(e: Equipment, qty = 1): QuoteLine {
  return { id: newId(), equipmentId: e.id, name: [e.name, e.brand].filter(Boolean).join(" — "), unit: e.unit, qty, unitCents: e.priceCents };
}

export function clientSnapshot(c: Pick<Client, "name" | "contactName" | "email" | "phone" | "street" | "zip" | "city">): QuoteClient {
  return { name: c.name, contactName: c.contactName, email: c.email, phone: c.phone, address: formatAddress(c) };
}

/** Prochain numéro DEV-AAAA-001, 002… selon les devis existants de l'année. */
export function nextQuoteNumber(existing: string[], date: string): string {
  const year = date.slice(0, 4);
  const re = new RegExp(`^DEV-${year}-(\\d+)$`);
  const max = existing.reduce((m, n) => {
    const hit = re.exec(n);
    return hit ? Math.max(m, parseInt(hit[1], 10)) : m;
  }, 0);
  return `DEV-${year}-${String(max + 1).padStart(3, "0")}`;
}

/** Nouveau devis : une section par pièce (non archivée) du projet, infos du client copiées. */
export function newQuote(p: { project: Project; rooms: Room[]; client: Client | null; existingNumbers: string[]; today: string }): QuoteDraft {
  const { project, rooms, client, today } = p;
  const q: QuoteDraft = {
    number: nextQuoteNumber(p.existingNumbers, today),
    projectId: project.id, projectName: project.name, clientId: project.clientId,
    client: client ? clientSnapshot(client) : { name: project.clientName, contactName: "", email: "", phone: "", address: formatAddress(project) },
    title: project.name, date: today, validityDays: 30, status: "draft",
    sections: rooms.filter((r) => !r.archived).sort((a, b) => a.order - b.order).map((r) => emptySection(r.label, r.id)),
    globalLabourLabel: "Main d'œuvre générale", globalLabourCents: 0, notes: "", totalCents: 0,
  };
  return q;
}

export type QuoteErrors = { title?: string; date?: string; sections?: string; lines?: string };

export function validateQuote(q: QuoteDraft): QuoteErrors {
  const e: QuoteErrors = {};
  if (!q.title.trim()) e.title = "Le titre est obligatoire.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date)) e.date = "Date invalide.";
  if (q.sections.length === 0) e.sections = "Ajoutez au moins une pièce.";
  const badQty = (n: number) => !(n > 0) || n > 99_999 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6;
  const bad = q.sections.some((s) => s.lines.some((l) => !l.name.trim() || badQty(l.qty) || !Number.isInteger(l.unitCents) || l.unitCents < 0));
  if (bad) e.lines = "Une ligne est invalide (nom, quantité > 0, prix).";
  if (quoteTotal(q) > 9_999_999_999) e.lines = "Total trop élevé.";
  return e;
}

export function withTotal(q: QuoteDraft): QuoteDraft {
  return { ...q, totalCents: quoteTotal(q) };
}

/** Quantité affichée : 2 → "2", 12.5 → "12,5". */
export function formatQty(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/** "12,5" → 12.5 ; null si invalide. */
export function parseQty(input: string): number | null {
  const c = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(c)) return null;
  const n = parseFloat(c);
  return n > 0 && n <= 99_999 ? n : null;
}

export function quoteFileName(q: Pick<Quote, "number" | "client">): string {
  const who = q.client.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${q.number}${who ? `-${who}` : ""}.pdf`;
}

export function mailSubject(q: Pick<Quote, "number" | "title">): string {
  return `Devis ${q.number} — ${q.title}`;
}

export function mailBody(q: Pick<Quote, "number" | "title" | "client" | "totalCents" | "validityDays">, sender: string): string {
  const hello = q.client.contactName || q.client.name;
  return [
    `Bonjour ${hello},`, "",
    `Veuillez trouver ci-joint notre devis ${q.number} « ${q.title} » d'un montant total de ${formatEuros(q.totalCents)} TTC.`,
    `Ce devis est valable ${q.validityDays} jours.`, "",
    "Je reste à votre disposition pour toute question.", "",
    "Cordialement,", sender,
  ].join("\n");
}

export function mailtoLink(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}

export interface BillingPlan { finance: ProjectFinance; error: string | null; previousBilled: number; materialIncluded: boolean }

/**
 * Devis accepté → montant facturé du projet : le total TTC du devis devient « montant facturé » ; si le matériel est fourni,
 * le total des équipements devient le « matériel » (exclu de la base des frais de maintenance). L'acompte et les échéances existants sont conservés.
 */
export function planQuoteBilling(quote: Pick<Quote, "sections" | "globalLabourCents">, project: Pick<Project, "status">, current: ProjectFinance | undefined, materialProvided: boolean): BillingPlan {
  const billed = quoteTotal(quote);
  const material = materialProvided ? Math.min(equipmentTotal(quote), billed) : 0;
  const base = current ?? { billedAmount: 0, depositAmount: 0, materialAmount: 0, installments: [] };
  const finance: ProjectFinance = { billedAmount: billed, depositAmount: base.depositAmount, materialAmount: material, installments: base.installments };
  let error: string | null = null;
  if (project.status === "invoiced") error = "Le projet est déjà « Facturé » : ses frais de maintenance sont calculés. Repassez-le à « Terminé » avant de changer le montant.";
  else if (billed <= 0) error = "Le total du devis est à 0 : rien à facturer.";
  else error = validateFinance(finance);
  return { finance, error, previousBilled: base.billedAmount, materialIncluded: materialProvided };
}
