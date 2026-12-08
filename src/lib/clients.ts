import { isValidEmail, isValidPhone } from "@/lib/users";

export type ClientKind = "individual" | "company";

export interface ClientData {
  name: string;
  kind: ClientKind;
  contactName: string;
  phone: string;
  email: string;
  street: string;
  zip: string;
  city: string;
  notes: string;
}

export interface Client extends ClientData {
  id: string;
  archived: boolean;
}

export const KIND_LABELS: Record<ClientKind, string> = { individual: "Particulier", company: "Professionnel" };

export function emptyClient(): ClientData {
  return { name: "", kind: "individual", contactName: "", phone: "", email: "", street: "", zip: "", city: "", notes: "" };
}

export type ClientErrors = Partial<Record<keyof ClientData, string>>;

export function validateClient(d: ClientData): ClientErrors {
  const e: ClientErrors = {};
  if (!d.name.trim()) e.name = "Le nom est obligatoire.";
  else if (d.name.trim().length > 120) e.name = "120 caractères maximum.";
  if (d.email.trim() && !isValidEmail(d.email)) e.email = "Adresse e-mail invalide.";
  if (!isValidPhone(d.phone)) e.phone = "Téléphone invalide.";
  if (d.zip.trim().length > 10) e.zip = "Code postal trop long.";
  if (d.notes.length > 2000) e.notes = "2000 caractères maximum.";
  return e;
}

/** Nettoie les espaces avant enregistrement. */
export function normalizeClient(d: ClientData): ClientData {
  const t = (v: string) => v.trim();
  return {
    name: t(d.name), kind: d.kind, contactName: t(d.contactName), phone: t(d.phone), email: t(d.email).toLowerCase(),
    street: t(d.street), zip: t(d.zip), city: t(d.city), notes: d.notes.trim(),
  };
}

export function formatAddress(c: Pick<ClientData, "street" | "zip" | "city">): string {
  const cityLine = [c.zip, c.city].filter(Boolean).join(" ");
  return [c.street, cityLine].filter(Boolean).join(", ");
}

/** Lien « ouvrir dans Maps » (téléphone : lance la navigation). null si pas d'adresse. */
export function mapsLink(c: Pick<ClientData, "street" | "zip" | "city">): string | null {
  const a = formatAddress(c);
  return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}` : null;
}

export function telLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function duplicateName(name: string): string {
  return `${name.replace(/ \(copie\)$/, "")} (copie)`;
}

export function filterClients(clients: Client[], f: { query: string; showArchived: boolean }): Client[] {
  const q = f.query.trim().toLowerCase();
  return clients
    .filter((c) => f.showArchived || !c.archived)
    .filter((c) => !q || [c.name, c.contactName, c.phone, c.email, c.city, c.street].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
