/** Catalogue d'équipements (prix TTC en centimes). Réservé à l'administrateur. */

export const CATEGORIES = [
  "Électricité", "Câbles", "Plomberie", "Chauffage et climatisation", "Éclairage", "Autre",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const UNITS = ["pièce", "mètre", "lot", "heure", "m²"] as const;

export interface EquipmentData {
  name: string;
  category: string;
  brand: string;
  reference: string;
  unit: string;
  priceCents: number;
}

export interface Equipment extends EquipmentData {
  id: string;
  archived: boolean;
}

export function emptyEquipment(): EquipmentData {
  return { name: "", category: CATEGORIES[0], brand: "", reference: "", unit: "pièce", priceCents: 0 };
}

export type EquipmentErrors = Partial<Record<keyof EquipmentData, string>>;

export function validateEquipment(d: EquipmentData): EquipmentErrors {
  const e: EquipmentErrors = {};
  if (!d.name.trim()) e.name = "Le nom est obligatoire.";
  else if (d.name.trim().length > 120) e.name = "120 caractères maximum.";
  if (!d.unit.trim()) e.unit = "Choisissez une unité.";
  if (!Number.isInteger(d.priceCents) || d.priceCents < 0 || d.priceCents > 9_999_999_999) e.priceCents = "Prix invalide.";
  if (d.brand.length > 60) e.brand = "60 caractères maximum.";
  if (d.reference.length > 60) e.reference = "60 caractères maximum.";
  return e;
}

export function normalizeEquipment(d: EquipmentData): EquipmentData {
  return {
    name: d.name.trim(), category: d.category.trim() || "Autre", brand: d.brand.trim(), reference: d.reference.trim(),
    unit: d.unit.trim() || "pièce", priceCents: d.priceCents,
  };
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filterEquipment(items: Equipment[], o: { query?: string; category?: string; showArchived?: boolean }): Equipment[] {
  const q = fold((o.query ?? "").trim());
  return items
    .filter((i) => (o.showArchived ? true : !i.archived))
    .filter((i) => !o.category || i.category === o.category)
    .filter((i) => !q || fold(`${i.name} ${i.brand} ${i.reference} ${i.category}`).includes(q))
    .sort((a, b) => a.category.localeCompare(b.category, "fr") || a.name.localeCompare(b.name, "fr"));
}

/** Équipements de départ : noms uniquement, PRIX À 0 (à renseigner par Djince : aucun prix n'est inventé). */
export const STARTER_EQUIPMENT: EquipmentData[] = [
  { name: "Interrupteur simple", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur va-et-vient", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise de courant 2P+T", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise RJ45", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tableau électrique 3 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur différentiel", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Câble 1,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble 2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble 6 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Pompe à chaleur", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité extérieure Nagano", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Split intérieur", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
];
