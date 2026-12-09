import { collection, getCountFromServer } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";

export const USAGE_COLLECTIONS: [string, string][] = [
  ["users", "Utilisateurs"], ["clients", "Clients"], ["projects", "Projets"], ["rooms", "Pièces"], ["tasks", "Tâches"],
  ["externals", "Personnes externes"], ["transactions", "Écritures financières"], ["maintenanceContracts", "Contrats d'entretien"],
  ["maintenanceInterventions", "Interventions"], ["maintenanceLedger", "Frais de maintenance"],
];

export interface UsageRow { name: string; label: string; count: number | null }

/** Nombre de documents par collection (comptage Firestore : 1 lecture pour 1000 documents). Réservé au super administrateur. */
export async function countUsage(): Promise<UsageRow[]> {
  const { db } = getFirebase();
  return Promise.all(USAGE_COLLECTIONS.map(async ([name, label]) => {
    try { return { name, label, count: (await getCountFromServer(collection(db, name))).data().count }; } catch { return { name, label, count: null }; }
  }));
}
