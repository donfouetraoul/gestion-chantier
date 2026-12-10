import { collection, getDocs } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { APP_VERSION } from "@/lib/version";

/** Collections sauvegardées (les photos de tâches, volumineuses, sont exclues). */
export const BACKUP_COLLECTIONS = [
  "users", "invitations", "clients", "projects", "projectFinance", "rooms", "tasks", "externals", "projectExternals",
  "transactions", "maintenanceContracts", "contractFinance", "maintenanceInterventions", "maintenanceLedger",
  "equipmentCatalog", "quotes", "settings", "userRates",
] as const;

/** Valeur Firestore → JSON : horodatages en texte ISO, récursif. */
export function toPlain(v: unknown): unknown {
  if (v === null || typeof v !== "object") return v;
  if (typeof (v as { toDate?: unknown }).toDate === "function") {
    try { return ((v as { toDate: () => Date }).toDate()).toISOString(); } catch { return null; }
  }
  if (Array.isArray(v)) return v.map(toPlain);
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) out[k] = toPlain(x);
  return out;
}

export interface Backup {
  app: "gestion-chantier";
  version: string;
  exportedAt: string;
  exportedBy: string;
  counts: Record<string, number>;
  errors: Record<string, string>;
  data: Record<string, Record<string, unknown>[]>;
}

export interface RawDoc { id: string; data: () => unknown }

export function assembleBackup(
  results: Record<string, RawDoc[] | Error>, exportedBy: string, now: Date = new Date(),
): Backup {
  const b: Backup = { app: "gestion-chantier", version: APP_VERSION, exportedAt: now.toISOString(), exportedBy, counts: {}, errors: {}, data: {} };
  for (const [name, r] of Object.entries(results)) {
    if (r instanceof Error) { b.errors[name] = r.message || "erreur"; continue; }
    b.data[name] = r.map((d) => ({ id: d.id, ...(toPlain(d.data()) as Record<string, unknown>) }));
    b.counts[name] = r.length;
  }
  return b;
}

export function backupFileName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `sauvegarde-chantier-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export async function exportBackup(exportedBy: string): Promise<Backup> {
  const { db } = getFirebase();
  const results: Record<string, RawDoc[] | Error> = {};
  for (const name of BACKUP_COLLECTIONS) {
    try { results[name] = (await getDocs(collection(db, name))).docs; }
    catch (e) { results[name] = e instanceof Error ? e : new Error("refusé"); }
  }
  return assembleBackup(results, exportedBy);
}

export function downloadBackup(b: Backup): string {
  const name = backupFileName();
  const url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return name;
}
