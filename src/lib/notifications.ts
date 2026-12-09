/**
 * Phase 10 — Rappels (interventions d'entretien, échéances de contrats, échéances de projets).
 * Module PUR et autonome (aucun import de l'application) : il est utilisé par l'application (cloche)
 * ET par le job quotidien GitHub Actions (e-mails). Dates AAAA-MM-JJ, montants en centimes TTC.
 */
export type Bucket = "J-7" | "J-1" | "J" | "late";
export type ReminderKind = "intervention" | "contract-due" | "project-due";

export interface SrcIntervention { id: string; contractId: string; technicianId: string; plannedDate: string; status: string }
export interface SrcContract { id: string; equipment: string; clientName: string; address: string; technicianId: string; status: string; archived: boolean }
export interface SrcInstallment { dueDate: string; amount: number; paid: boolean }
export interface SrcProject { id: string; name: string; archived: boolean }
export interface Sources {
  interventions: SrcIntervention[];
  contracts: SrcContract[];
  /** Échéances de contrats (administrateur seulement). */
  contractSchedules: Record<string, { dueDate: string; amount: number; paidAt: string }[]>;
  projects: SrcProject[];
  /** Échéances de projets (administrateur seulement). */
  projectInstallments: Record<string, SrcInstallment[]>;
}
export const emptySources = (): Sources => ({ interventions: [], contracts: [], contractSchedules: {}, projects: [], projectInstallments: {} });

export interface Reminder {
  /** Identifiant stable de l'événement (sans palier). */
  sourceKey: string;
  /** Identifiant de la notification = événement + palier : change quand on passe de J-7 à J-1, etc. */
  key: string;
  kind: ReminderKind;
  bucket: Bucket;
  days: number; // jours restants (négatif = en retard)
  date: string;
  title: string;
  body: string;
  href: string;
  /** Technicien concerné (intervention) : reçoit le rappel. */
  technicianId: string;
  /** Rappel d'ordre financier : administrateur uniquement. */
  financial: boolean;
}

export interface Person { uid: string; email: string; displayName: string; role: string; active: boolean }

// ------------------------------------------------------------------ dates

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const toUtc = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

/** Jours entre deux dates (to − from). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

/** Date du jour à Paris (AAAA-MM-JJ), indépendante du fuseau du serveur. */
export function todayParis(now: Date = new Date()): string {
  const p = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return p; // fr-CA = AAAA-MM-JJ
}

export const fmtDate = (iso: string) => (ISO.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);
export const fmtEuros = (cents: number) =>
  (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\s ]/g, " ") + " €";

/** Palier d'un événement à `days` jours. Au-delà de 7 jours : pas de rappel. */
export function bucketFor(days: number): Bucket | null {
  if (days < 0) return "late";
  if (days === 0) return "J";
  if (days === 1) return "J-1";
  if (days <= 7) return "J-7";
  return null;
}

/** Les e-mails ne partent qu'aux 3 paliers exacts (7 jours, 1 jour, jour J) : un seul par palier. */
export const isEmailDay = (days: number) => days === 7 || days === 1 || days === 0;

export function whenLabel(days: number): string {
  if (days < 0) return `en retard de ${-days} jour${-days > 1 ? "s" : ""}`;
  if (days === 0) return "aujourd'hui";
  if (days === 1) return "demain";
  return `dans ${days} jours`;
}

// ------------------------------------------------------------------ construction des rappels

function make(r: Omit<Reminder, "bucket" | "key" | "days" | "body"> & { days: number; detail: string }): Reminder | null {
  const bucket = bucketFor(r.days);
  if (!bucket) return null;
  const { detail, ...rest } = r;
  return { ...rest, bucket, key: `${r.sourceKey}|${bucket}`, body: `${detail} — ${whenLabel(r.days)} (${fmtDate(r.date)})` };
}

/** Tous les rappels pertinents à la date `today`, du plus urgent au moins urgent. */
export function buildReminders(src: Sources, today: string): Reminder[] {
  const out: Reminder[] = [];
  const contracts = new Map(src.contracts.map((c) => [c.id, c]));
  for (const i of src.interventions) {
    const c = contracts.get(i.contractId);
    if (i.status !== "planned" || !c || c.archived || c.status !== "active") continue;
    const r = make({
      sourceKey: `iv:${i.id}`, kind: "intervention", days: daysBetween(today, i.plannedDate), date: i.plannedDate,
      title: `Entretien : ${c.equipment}`, detail: `${c.clientName}${c.address ? `, ${c.address}` : ""}`, href: "/maintenance",
      technicianId: i.technicianId, financial: false,
    });
    if (r) out.push(r);
  }
  for (const c of src.contracts) {
    if (c.archived || c.status !== "active") continue;
    for (const s of src.contractSchedules[c.id] ?? []) {
      if (s.paidAt) continue;
      const r = make({
        sourceKey: `cd:${c.id}:${s.dueDate}`, kind: "contract-due", days: daysBetween(today, s.dueDate), date: s.dueDate,
        title: `Échéance de contrat : ${c.equipment}`, detail: `${c.clientName}, ${fmtEuros(s.amount)} TTC à encaisser`, href: "/maintenance",
        technicianId: "", financial: true,
      });
      if (r) out.push(r);
    }
  }
  for (const p of src.projects) {
    if (p.archived) continue;
    for (const s of src.projectInstallments[p.id] ?? []) {
      if (s.paid) continue;
      const r = make({
        sourceKey: `pd:${p.id}:${s.dueDate}`, kind: "project-due", days: daysBetween(today, s.dueDate), date: s.dueDate,
        title: `Échéance de projet : ${p.name}`, detail: `${fmtEuros(s.amount)} TTC à encaisser`, href: "/projects",
        technicianId: "", financial: true,
      });
      if (r) out.push(r);
    }
  }
  return out.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title, "fr"));
}

/** Rappels visibles par l'utilisateur connecté dans l'application. */
export function remindersFor(all: Reminder[], viewer: { uid: string; role: string }): Reminder[] {
  const admin = viewer.role === "admin" || viewer.role === "superadmin";
  const staff = admin || viewer.role === "manager";
  return all.filter((r) => (r.financial ? admin : staff || r.technicianId === viewer.uid));
}

// ------------------------------------------------------------------ e-mails (job quotidien)

export interface EmailPlan { key: string; to: string; subject: string; text: string }

/** Destinataires d'un rappel : le technicien concerné et les administrateurs (jamais le super administrateur). */
export function recipientsOf(r: Reminder, people: Person[]): Person[] {
  return people.filter((p) => p.active && p.email && (p.role === "admin" || (!r.financial && p.uid === r.technicianId)));
}

/**
 * E-mails à envoyer aujourd'hui : un par rappel, par palier exact (7 j / 1 j / jour J) et par destinataire.
 * `alreadySent` contient les clés déjà envoyées : relancer le job ne crée jamais de doublon.
 */
export function planEmails(all: Reminder[], people: Person[], alreadySent: Set<string>, appUrl: string): EmailPlan[] {
  const plans: EmailPlan[] = [];
  for (const r of all) {
    if (!isEmailDay(r.days)) continue;
    for (const p of recipientsOf(r, people)) {
      const key = `${r.key}|${p.email.toLowerCase()}`;
      if (alreadySent.has(key)) continue;
      plans.push({
        key, to: p.email,
        subject: `Rappel — ${r.title} (${whenLabel(r.days)})`,
        text: `Bonjour ${p.displayName || ""},\n\n${r.title}\n${r.body}\n\nOuvrir l'application : ${appUrl}${r.href}\n\n— Chantier Djince (message automatique)`,
      });
    }
  }
  return plans;
}

// ------------------------------------------------------------------ « lu » (par appareil)

export const readStorageKey = (uid: string) => `gc-notifs-read:${uid}`;

export function parseReadSet(raw: string | null): Set<string> {
  try { const a = JSON.parse(raw ?? "[]"); return new Set(Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []); } catch { return new Set(); }
}

/** On ne garde que les clés encore utiles, pour que la liste ne grossisse pas indéfiniment. */
export function pruneRead(read: Set<string>, current: Reminder[]): string[] {
  const live = new Set(current.map((r) => r.key));
  return [...read].filter((k) => live.has(k));
}
