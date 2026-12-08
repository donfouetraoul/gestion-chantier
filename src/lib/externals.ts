/** Intervenants et fournisseurs externes : personnes SANS compte, suivies par le chef de chantier. */
export type ExternalKind = "worker" | "supplier";
export const KIND_LABELS: Record<ExternalKind, string> = { worker: "Intervenant", supplier: "Fournisseur" };

export interface External {
  id: string;
  kind: ExternalKind;
  name: string;
  phone: string;
  email: string;
  trade: string;
  notes: string;
  archived: boolean;
}
export type ExternalDraft = Omit<External, "id" | "archived">;
export const emptyExternal = (kind: ExternalKind = "worker"): ExternalDraft => ({ kind, name: "", phone: "", email: "", trade: "", notes: "" });

export function validateExternal(d: ExternalDraft): string | null {
  if (!d.name.trim()) return "Le nom est obligatoire.";
  if (d.name.trim().length > 80) return "Le nom est trop long (80 caractères maximum).";
  const phone = d.phone.trim();
  if (phone && !(/^[\d\s+().-]+$/.test(phone) && phone.replace(/\D/g, "").length >= 6 && phone.length <= 30)) return "Téléphone invalide.";
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) return "E-mail invalide.";
  if (d.trade.length > 60) return "Métier trop long (60 caractères maximum).";
  if (d.notes.length > 2000) return "Notes trop longues (2000 caractères maximum).";
  return null;
}

export function filterExternals(list: External[], f: { query: string; kind: ExternalKind | "all"; showArchived: boolean }): External[] {
  const q = f.query.trim().toLowerCase();
  return list
    .filter((e) => f.showArchived || !e.archived)
    .filter((e) => f.kind === "all" || e.kind === f.kind)
    .filter((e) => !q || [e.name, e.trade, e.phone].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** Ligne de rémunération : montant forfaitaire TTC (centimes) prévu pour une personne sur un projet. */
export interface ProjectExternalLine {
  id: string;
  projectId: string;
  externalId: string;
  externalName: string;
  kind: ExternalKind;
  label: string;
  amount: number;
  paid: boolean;
}

export function summarizeLines(lines: Pick<ProjectExternalLine, "amount" | "paid" | "kind">[]) {
  const sum = (xs: typeof lines) => xs.reduce((s, l) => s + l.amount, 0);
  const total = sum(lines);
  const paid = sum(lines.filter((l) => l.paid));
  return {
    total, paid, remaining: total - paid,
    workers: sum(lines.filter((l) => l.kind === "worker")),
    suppliers: sum(lines.filter((l) => l.kind === "supplier")),
  };
}
