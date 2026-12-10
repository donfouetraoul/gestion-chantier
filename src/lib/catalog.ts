/** Catalogue d'équipements (prix TTC en centimes). Réservé à l'administrateur. */

export const CATEGORIES = [
  "Électricité", "Câbles", "Éclairage", "Plomberie", "Chauffage et climatisation", "Ventilation", "Sécurité et domotique", "Autre",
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

/** Liste de départ (prix à 0 : à renseigner par Djince, aucun prix n'est inventé). Modifiable, supprimable, complétable. */
export const STARTER_EQUIPMENT: EquipmentData[] = [
  { name: "Interrupteur simple allumage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur double allumage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur va-et-vient", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur permutateur", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bouton poussoir", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Variateur d'éclairage", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur volet roulant", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise de courant 2P+T", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise de courant 2P+T double", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise 2P+T avec protection USB", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise spécialisée 32 A (cuisson)", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise RJ45 catégorie 6", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise TV / satellite", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise téléphone", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Plaque de finition 1 poste", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Plaque de finition 2 postes", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Plaque de finition 3 postes", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Boîte d'encastrement", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Boîte d'encastrement double", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Boîte de dérivation", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tableau électrique 1 rangée", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tableau électrique 2 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tableau électrique 3 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tableau électrique 4 rangées", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Coffret de communication", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur 10 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur 16 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur 20 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur 32 A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur différentiel 30 mA", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur différentiel 40 A type A", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interrupteur différentiel 63 A type AC", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Parafoudre", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Contacteur jour/nuit", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Télérupteur", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Disjoncteur de branchement", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Peigne d'alimentation", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Obturateur de tableau", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bornier de terre", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Gaine ICTA Ø 16", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Gaine ICTA Ø 20", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Gaine ICTA Ø 25", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Goulotte 40 x 25", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Goulotte 60 x 40", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Moulure", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chemin de câbles", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Collier de fixation (sachet)", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Domino / connecteur (sachet)", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Piquet de terre", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Barrette de terre", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Compteur / tableau de comptage", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise extérieure étanche IP44", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Borne de recharge véhicule électrique", category: "Électricité", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Câble R2V / U1000 3G1,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 1,5 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V / U1000 3G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 2,5 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V / U1000 3G4 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 4 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V / U1000 3G6 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 6 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V / U1000 3G10 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 10 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V / U1000 3G16 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Fil H07V-U 16 mm² (phase)", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V 5G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V 5G6 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble R2V 5G10 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble RJ45 cat 6 U/UTP", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble RJ45 cat 6 F/UTP", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble coaxial TV", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble haut-parleur 2 x 1,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble téléphone 298", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble alimentation extérieur enterré 3G2,5 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble de terre vert/jaune 16 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Câble thermostat 2 x 0,75 mm²", category: "Câbles", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Rouleau de câble 3G1,5 mm² (100 m)", category: "Câbles", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Rouleau de câble 3G2,5 mm² (100 m)", category: "Câbles", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Spot LED encastrable", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Spot LED orientable", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Plafonnier LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Réglette LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Applique murale intérieure", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Applique extérieure", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Projecteur LED extérieur", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Projecteur LED avec détecteur", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Ruban LED (kit)", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Dalle LED 60 x 60", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Suspension", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Ampoule LED E27", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Ampoule LED GU10", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Détecteur de présence", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Détecteur crépusculaire", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Hublot étanche", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bloc de secours (BAES)", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Borne / balise de jardin", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Transformateur LED", category: "Éclairage", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chauffe-eau électrique 100 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chauffe-eau électrique 150 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chauffe-eau électrique 200 L", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chauffe-eau thermodynamique", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Groupe de sécurité", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Mitigeur lavabo", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Mitigeur évier", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Mitigeur douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Mitigeur thermostatique bain/douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Colonne de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Receveur de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Paroi de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "WC suspendu avec bâti-support", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "WC à poser", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Lavabo / vasque", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Meuble vasque", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Évier inox", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Robinet d'arrêt", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Vanne quart de tour", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Siphon", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bonde de douche", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Réducteur de pression", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Adoucisseur d'eau", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Surpresseur", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Nourrice / collecteur", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Flexible de raccordement", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Lave-mains", category: "Plomberie", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Tube multicouche Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube multicouche Ø 20", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube cuivre Ø 14", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube cuivre Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube PER Ø 16", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube PVC évacuation Ø 40", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Tube PVC évacuation Ø 100", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Isolant de tuyauterie", category: "Plomberie", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Raccords et fixations plomberie (lot)", category: "Plomberie", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Colle / téflon / joints (lot)", category: "Plomberie", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Pompe à chaleur air/eau", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Pompe à chaleur air/air (multi-split)", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Ballon tampon", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Circulateur", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Vase d'expansion", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chaudière gaz condensation", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chaudière fioul", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Poêle à granulés", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Poêle à bois", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Insert cheminée", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Radiateur électrique à inertie", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Radiateur électrique panneau rayonnant", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Sèche-serviettes électrique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Radiateur eau chaude", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Plancher chauffant électrique (kit)", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Thermostat d'ambiance", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Thermostat connecté", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Robinet thermostatique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité extérieure monosplit", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité extérieure bi-split", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité extérieure tri-split", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Split intérieur mural", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Split intérieur console", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Split intérieur cassette", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Climatisation gainable", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Support mural unité extérieure", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Pompe de relevage condensats", category: "Chauffage et climatisation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité extérieure Nagano", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Unité intérieure Nagano", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Pompe à chaleur Alféa", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Chauffe-eau thermodynamique Aéromax", category: "Chauffage et climatisation", brand: "Thermor", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Liaison frigorifique pré-isolée 1/4 - 3/8", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Liaison frigorifique pré-isolée 1/4 - 1/2", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Gaine de condensats", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Goulotte de climatisation", category: "Chauffage et climatisation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Mise en service et charge de fluide", category: "Chauffage et climatisation", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Kit de raccordement hydraulique", category: "Chauffage et climatisation", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "VMC simple flux autoréglable", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "VMC simple flux hygroréglable", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "VMC double flux", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bouche d'extraction cuisine", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bouche d'extraction salle de bain", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bouche d'insufflation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Entrée d'air", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Extracteur d'air salle de bain", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Hotte aspirante", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Caisson de ventilation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Grille de ventilation", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Clapet anti-retour", category: "Ventilation", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Gaine VMC souple Ø 125", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Gaine VMC rigide Ø 125", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Gaine isolée Ø 160", category: "Ventilation", brand: "", reference: "", unit: "mètre", priceCents: 0 },
  { name: "Détecteur de fumée (DAAF)", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Détecteur de monoxyde de carbone", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Alarme / centrale d'alarme", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Détecteur d'ouverture", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Sirène extérieure", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Caméra de surveillance", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Interphone / visiophone", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Sonnette connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Serrure connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Box domotique", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Prise connectée", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Module volet roulant connecté", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Moteur de volet roulant", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Moteur de portail", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Barrière / portail motorisé", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Télécommande", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Clavier à code", category: "Sécurité et domotique", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Placo BA13", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Rail / montant métallique", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Porte intérieure", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Bloc-porte", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Fenêtre PVC", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Porte d'entrée", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Volet roulant", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Carrelage sol", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Faïence murale", category: "Autre", brand: "", reference: "", unit: "pièce", priceCents: 0 },
  { name: "Petit matériel et consommables", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Évacuation des gravats", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Protection de chantier", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Déplacement / transport", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Forfait déplacement et mise en service", category: "Autre", brand: "", reference: "", unit: "lot", priceCents: 0 },
  { name: "Isolation laine de verre", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Isolation laine de roche", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Peinture murs et plafonds", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Enduit de finition", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Parquet / sol stratifié", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Carrelage (pose)", category: "Autre", brand: "", reference: "", unit: "m²", priceCents: 0 },
  { name: "Main d'œuvre horaire", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0 },
  { name: "Main d'œuvre qualifiée (électricien)", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0 },
  { name: "Main d'œuvre plombier-chauffagiste", category: "Autre", brand: "", reference: "", unit: "heure", priceCents: 0 },
];

/** Équipements de la liste de départ pas encore au catalogue (comparaison nom + marque, sans accents ni casse). */
export function missingStarter(existing: Pick<Equipment, "name" | "brand">[]): EquipmentData[] {
  const key = (e: { name: string; brand: string }) => fold(`${e.name}|${e.brand}`);
  const have = new Set(existing.map(key));
  return STARTER_EQUIPMENT.filter((e) => !have.has(key(e)));
}
