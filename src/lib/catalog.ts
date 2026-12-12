/** Catalogue d'équipements (prix TTC en centimes). Réservé à l'administrateur. */

export const CATEGORIES = [
  "Prestations électricité", "Prestations climatisation et PAC", "Électricité", "Câbles", "Éclairage", "Plomberie", "Chauffage et climatisation", "Ventilation", "Sécurité et domotique", "Autre",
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
  /** Texte affiché après le nom sur le devis (ex. « fourniture et pose d'une prise… »). Facultatif. */
  description: string;
}

export interface Equipment extends EquipmentData {
  id: string;
  archived: boolean;
}

export function emptyEquipment(): EquipmentData {
  return { name: "", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" };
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
  if (d.description.length > 500) e.description = "500 caractères maximum.";
  return e;
}

export function normalizeEquipment(d: EquipmentData): EquipmentData {
  return {
    name: d.name.trim(), category: d.category.trim() || "Autre", brand: d.brand.trim(), reference: d.reference.trim(),
    unit: d.unit.trim() || "pièce", priceCents: d.priceCents, description: d.description.trim(),
  };
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filterEquipment(items: Equipment[], o: { query?: string; category?: string; showArchived?: boolean }): Equipment[] {
  const q = fold((o.query ?? "").trim());
  return items
    .filter((i) => (o.showArchived ? true : !i.archived))
    .filter((i) => !o.category || i.category === o.category)
    .filter((i) => !q || fold(`${i.name} ${i.brand} ${i.reference} ${i.category} ${i.description}`).includes(q))
    .sort((a, b) => a.category.localeCompare(b.category, "fr") || a.name.localeCompare(b.name, "fr"));
}

/** Liste de départ (prix à 0 : à renseigner par Djince, aucun prix n'est inventé). Modifiable, supprimable, complétable. */
export const STARTER_EQUIPMENT: EquipmentData[] = [
  { name: "Interrupteur simple allumage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur double allumage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur va-et-vient", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur permutateur", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bouton poussoir", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Variateur d'éclairage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur volet roulant", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise de courant 2P+T", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise de courant 2P+T double", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise 2P+T avec protection USB", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise spécialisée 32 A (cuisson)", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise RJ45 catégorie 6", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise TV / satellite", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise téléphone", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Plaque de finition 1 poste", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Plaque de finition 2 postes", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Plaque de finition 3 postes", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Boîte d'encastrement", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Boîte d'encastrement double", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Boîte de dérivation", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Tableau électrique 1 rangée", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Tableau électrique 2 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Tableau électrique 3 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Tableau électrique 4 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Coffret de communication", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur 10 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur 16 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur 20 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur 32 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur différentiel 30 mA", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur différentiel 40 A type A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interrupteur différentiel 63 A type AC", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Parafoudre", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Contacteur jour/nuit", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Télérupteur", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Disjoncteur de branchement", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Peigne d'alimentation", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Obturateur de tableau", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bornier de terre", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Gaine ICTA Ø 16", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Gaine ICTA Ø 20", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Gaine ICTA Ø 25", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Goulotte 40 x 25", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Goulotte 60 x 40", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Moulure", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chemin de câbles", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Collier de fixation (sachet)", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Domino / connecteur (sachet)", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Piquet de terre", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Barrette de terre", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Compteur / tableau de comptage", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise extérieure étanche IP44", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Borne de recharge véhicule électrique", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G1,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 1,5 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 2,5 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G4 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 4 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G6 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 6 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G10 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 10 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V / U1000 3G16 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Fil H07V-U 16 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V 5G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V 5G6 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble R2V 5G10 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble RJ45 cat 6 U/UTP", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble RJ45 cat 6 F/UTP", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble coaxial TV", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble haut-parleur 2 x 1,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble téléphone 298", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble alimentation extérieur enterré 3G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble de terre vert/jaune 16 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Câble thermostat 2 x 0,75 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Rouleau de câble 3G1,5 mm² (100 m)", category: "Câbles", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Rouleau de câble 3G2,5 mm² (100 m)", category: "Câbles", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Spot LED encastrable", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Spot LED orientable", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Plafonnier LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Réglette LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Applique murale intérieure", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Applique extérieure", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Projecteur LED extérieur", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Projecteur LED avec détecteur", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Ruban LED (kit)", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Dalle LED 60 x 60", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Suspension", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Ampoule LED E27", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Ampoule LED GU10", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Détecteur de présence", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Détecteur crépusculaire", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Hublot étanche", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bloc de secours (BAES)", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Borne / balise de jardin", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Transformateur LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chauffe-eau électrique 100 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chauffe-eau électrique 150 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chauffe-eau électrique 200 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chauffe-eau thermodynamique", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Groupe de sécurité", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Mitigeur lavabo", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Mitigeur évier", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Mitigeur douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Mitigeur thermostatique bain/douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Colonne de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Receveur de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Paroi de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "WC suspendu avec bâti-support", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "WC à poser", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Lavabo / vasque", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Meuble vasque", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Évier inox", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Robinet d'arrêt", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Vanne quart de tour", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Siphon", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bonde de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Réducteur de pression", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Adoucisseur d'eau", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Surpresseur", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Nourrice / collecteur", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Flexible de raccordement", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Lave-mains", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Tube multicouche Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube multicouche Ø 20", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube cuivre Ø 14", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube cuivre Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube PER Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube PVC évacuation Ø 40", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Tube PVC évacuation Ø 100", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Isolant de tuyauterie", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Raccords et fixations plomberie (lot)", category: "Plomberie", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Colle / téflon / joints (lot)", category: "Plomberie", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Pompe à chaleur air/eau", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Pompe à chaleur air/air (multi-split)", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Ballon tampon", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Circulateur", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Vase d'expansion", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chaudière gaz condensation", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chaudière fioul", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Poêle à granulés", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Poêle à bois", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Insert cheminée", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Radiateur électrique à inertie", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Radiateur électrique panneau rayonnant", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Sèche-serviettes électrique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Radiateur eau chaude", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Plancher chauffant électrique (kit)", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Thermostat d'ambiance", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Thermostat connecté", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Robinet thermostatique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Unité extérieure monosplit", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Unité extérieure bi-split", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Unité extérieure tri-split", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Split intérieur mural", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Split intérieur console", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Split intérieur cassette", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Climatisation gainable", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Support mural unité extérieure", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Pompe de relevage condensats", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Unité extérieure Nagano", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Unité intérieure Nagano", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Pompe à chaleur Alféa", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Chauffe-eau thermodynamique Aéromax", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Liaison frigorifique pré-isolée 1/4 - 3/8", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Liaison frigorifique pré-isolée 1/4 - 1/2", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Gaine de condensats", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Goulotte de climatisation", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Mise en service et charge de fluide", category: "Chauffage et climatisation", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Kit de raccordement hydraulique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "VMC simple flux autoréglable", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "VMC simple flux hygroréglable", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "VMC double flux", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bouche d'extraction cuisine", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bouche d'extraction salle de bain", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bouche d'insufflation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Entrée d'air", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Extracteur d'air salle de bain", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Hotte aspirante", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Caisson de ventilation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Grille de ventilation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Clapet anti-retour", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Gaine VMC souple Ø 125", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Gaine VMC rigide Ø 125", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Gaine isolée Ø 160", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0, description: "" },
  { name: "Détecteur de fumée (DAAF)", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Détecteur de monoxyde de carbone", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Alarme / centrale d'alarme", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Détecteur d'ouverture", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Sirène extérieure", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Caméra de surveillance", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Interphone / visiophone", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Sonnette connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Serrure connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Box domotique", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Prise connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Module volet roulant connecté", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Moteur de volet roulant", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Moteur de portail", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Barrière / portail motorisé", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Télécommande", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Clavier à code", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Placo BA13", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Rail / montant métallique", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Porte intérieure", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Bloc-porte", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Fenêtre PVC", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Porte d'entrée", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Volet roulant", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Carrelage sol", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Faïence murale", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "" },
  { name: "Petit matériel et consommables", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Évacuation des gravats", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Protection de chantier", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Déplacement / transport", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Forfait déplacement et mise en service", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0, description: "" },
  { name: "Isolation laine de verre", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Isolation laine de roche", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Peinture murs et plafonds", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Enduit de finition", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Parquet / sol stratifié", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Carrelage (pose)", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0, description: "" },
  { name: "Main d'œuvre horaire", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0, description: "" },
  { name: "Main d'œuvre qualifiée (électricien)", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0, description: "" },
  { name: "Main d'œuvre plombier-chauffagiste", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0, description: "" },
];

/**
 * Prestations (fourniture + pose) reprises des devis réels de DJINCE ELEC, avec leurs prix. Modifiables à tout moment dans le catalogue.
 * Le nom s'affiche en gras sur le devis, suivi de la description.
 */
export const STARTER_PRESTATIONS: EquipmentData[] = [
  { name: "Installation tableau électrique", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 180000, description: "fourniture et pose d'un tableau électrique LEGRAND 3 rangées, avec 2 interrupteur différentiels 30 mA de 63A type AC et 1 interrupteur différentiel 30mA de 63A type A." },
  { name: "Installation tableau communication", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 30000, description: "fourniture et pose d'un tableau de communication LEGRAND." },
  { name: "Installation GTL", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 15000, description: "fourniture et pose d'une gaine technique." },
  { name: "Installation spot", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 7000, description: "fourniture et pose de spots." },
  { name: "Installation point lumineux", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 7000, description: "fourniture et pose d'un point lumineux." },
  { name: "Installation interrupteur", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 7000, description: "fourniture et pose d'un interrupteur simple." },
  { name: "Installation interrupteur va-et-vient", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 14000, description: "fourniture et pose d'interrupteur va-et-vient." },
  { name: "Installation prise", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 8000, description: "fourniture et pose d'une prise de courant 16A encastré dans une cloison en plaque de plâtre." },
  { name: "Installation prises internet", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 10000, description: "fourniture et pose prise internet RJ45 encastré dans une cloison en plaque de plâtre." },
  { name: "Installation câble en attente radiateur", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 6000, description: "fourniture et pose d'un câble en attente encastré dans une cloison en plaque de plâtre, pour un radiateur." },
  { name: "Installation câble en attente sèche serviette", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 6000, description: "fourniture et pose d'un câble en attente encastré dans une cloison en plaque de plâtre, pour un sèche serviette." },
  { name: "Installation câble en attente BEC", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 6000, description: "fourniture et pose d'un câble en attente encastré dans une cloison en plaque de plâtre, pour le BEC." },
  { name: "Installation câble en attente applique", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 6000, description: "fourniture et pose d'un câble en attente encastré dans une cloison en plaque de plâtre, pour une applique." },
  { name: "Installation blocs de prise machine à laver", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'un bloc de 2 prises 20A saignée dans la cloison existante, pour la machine à laver." },
  { name: "Installation prise four", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'une prise de courant 20A saignée dans la cloison existante." },
  { name: "Installation prise lave-vaisselle", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'une prise de courant 20A saignée dans la cloison existante." },
  { name: "Installation prise hotte", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'une prise de courant 20A saignée dans la cloison existante." },
  { name: "Installation prise micro-onde", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'une prise de courant 20A saignée dans la cloison existante." },
  { name: "Installation prise frigo", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'une prise de courant 20A saignée dans la cloison existante." },
  { name: "Installation prise plaque de cuisson", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 25000, description: "fourniture et pose d'une prise de courant 32A saignée dans la cloison existante." },
  { name: "Installation blocs de prise (crédence)", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'un bloc de 2 prises en hauteur (crédence)." },
  { name: "Installation blocs de prise", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 12000, description: "fourniture et pose d'un bloc de 2 prises." },
  { name: "Installation VMC", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 110000, description: "Fourniture et pose d'une VMC. Kit VMC simple flux hygroréglable ALDES Easyhome hygro compact premium. 1 bouche Ø 125 mm hygroréglable, 1 bouche Ø 80 mm hygroréglable (commande forcée par détection de mouvement), 1 bouche Ø 80 mm hygroréglable, un forage dans un mur en briques creuses ou agglos et une grille extérieure. L'installation comprend l'alimentation électrique." },
  { name: "Dépose anciens appareils existants", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "retrait de tous les anciens appareils existants, offert." },
  { name: "Prise en charge Consuel", category: "Prestations électricité", brand: "", reference: "", unit: "pièce", priceCents: 0, description: "d'une valeur de 150 €, offert." },
  { name: "Fourniture système de climatisation", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 265000, description: "Fourniture d'un système de climatisation Atlantic complet, puissance nominale 5 kW (unités intérieure et extérieure)." },
  { name: "Récupération fluide frigorigène", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 18000, description: "Récupération réglementaire du fluide frigorigène R410A." },
  { name: "Dépose anciennes unités", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 25000, description: "Dépose des anciennes unités intérieure et extérieure." },
  { name: "Évacuation anciens équipements", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 10000, description: "Évacuation des anciens équipements vers une filière appropriée." },
  { name: "Pose nouveau système", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 55000, description: "Pose du nouveau système et raccordements frigorifiques." },
  { name: "Raccordements électriques et finitions", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 25000, description: "Raccordements électriques et finitions de pose." },
  { name: "Mise en service", category: "Prestations climatisation et PAC", brand: "", reference: "", unit: "pièce", priceCents: 52000, description: "Contrôle d'étanchéité, tirage au vide, mise en service et essais." },
];

/** Équipements de la liste de départ pas encore au catalogue (comparaison nom + marque, sans accents ni casse). */
export function missingStarter(existing: Pick<Equipment, "name" | "brand">[]): EquipmentData[] {
  const key = (e: { name: string; brand: string }) => fold(`${e.name}|${e.brand}`);
  const have = new Set(existing.map(key));
  return [...STARTER_PRESTATIONS, ...STARTER_EQUIPMENT].filter((e) => !have.has(key(e)));
}
