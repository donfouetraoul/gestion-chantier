import type { Role, UserProfile } from "@/types/user";

/** "25", "25,5", "25.50 €" → centimes (2500, 2550, 2550). null si invalide ou hors limites (0–1000 €/h). */
export function eurosToCents(input: string): number | null {
  const cleaned = input.replace(/[€\s]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return cents <= 100000 ? cents : null;
}

export function formatEuros(cents: number): string {
  // Espaces insécables : ni les milliers ni le « € » ne peuvent passer à la ligne.
  return (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\s\u202f]/g, "\u00a0") + "\u00a0€";
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Téléphone facultatif : chiffres, espaces, + - . ( ) ; 6 à 30 caractères si renseigné. */
export function isValidPhone(phone: string): boolean {
  const p = phone.trim();
  return p === "" || (/^[\d\s+().-]+$/.test(p) && p.replace(/\D/g, "").length >= 6 && p.length <= 30);
}

export interface UserFilter {
  query: string;
  role: Role | "all";
  status: "all" | "active" | "inactive";
}

export function filterUsers(users: UserProfile[], f: UserFilter): UserProfile[] {
  const q = f.query.trim().toLowerCase();
  return users
    .filter((u) => f.role === "all" || u.role === f.role)
    .filter((u) => f.status === "all" || (f.status === "active") === u.active)
    .filter((u) => !q || [u.displayName, u.email, u.phone ?? ""].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "fr"));
}
