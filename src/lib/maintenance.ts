/**
 * Base de calcul des frais « Maintenance Application » (2 % par défaut, modifiable par le super admin) :
 * le montant TTC facturé, MOINS le matériel quand le projet inclut du matériel fourni par le chef de chantier.
 * Montants en centimes.
 */
export function maintenanceBase(billedTtc: number, materialTtc: number, materialIncluded: boolean): number {
  const material = materialIncluded ? Math.min(Math.max(materialTtc, 0), billedTtc) : 0;
  return Math.max(0, billedTtc - material);
}

/** Frais en centimes, arrondis au centime le plus proche. */
export function maintenanceFee(billedTtc: number, materialTtc: number, materialIncluded: boolean, percent: number): number {
  const p = Math.min(Math.max(percent, 0), 100);
  return Math.round((maintenanceBase(billedTtc, materialTtc, materialIncluded) * p) / 100);
}
