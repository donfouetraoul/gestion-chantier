/** Bibliothèque métier intégrée (statique, gratuite, hors ligne). Durées en minutes. */
export interface LibraryTask { name: string; minutes: number }
export interface LibraryCategory { id: string; label: string; tasks: LibraryTask[]; materials: string[] }

export const LIBRARY: LibraryCategory[] = [
  { id: "electricity", label: "Électricité", materials: ["Câble 1,5 / 2,5 mm²", "Gaine ICTA", "Prises et interrupteurs", "Tableau électrique", "Disjoncteurs", "Boîtes d'encastrement"], tasks: [
    { name: "Dépose de l'ancienne installation", minutes: 180 }, { name: "Passage des gaines et câbles", minutes: 240 }, { name: "Pose du tableau électrique", minutes: 300 },
    { name: "Pose prises et interrupteurs", minutes: 180 }, { name: "Pose des luminaires", minutes: 120 }, { name: "Raccordement et mise à la terre", minutes: 120 }, { name: "Tests et contrôle final", minutes: 90 } ] },
  { id: "plumbing", label: "Plomberie", materials: ["Tube multicouche / PER", "Raccords et colliers", "Siphon et évacuation PVC", "Robinetterie", "Chauffe-eau"], tasks: [
    { name: "Dépose des anciens équipements", minutes: 120 }, { name: "Alimentation eau chaude / froide", minutes: 240 }, { name: "Évacuations PVC", minutes: 180 },
    { name: "Pose sanitaires (vasque, WC, douche)", minutes: 240 }, { name: "Pose robinetterie", minutes: 90 }, { name: "Essai en pression et recherche de fuites", minutes: 60 } ] },
  { id: "hvac", label: "Climatisation", materials: ["Groupe extérieur", "Unité intérieure", "Liaison frigorifique", "Goulotte", "Support mural"], tasks: [
    { name: "Repérage et fixation des supports", minutes: 90 }, { name: "Pose de l'unité intérieure", minutes: 120 }, { name: "Pose du groupe extérieur", minutes: 90 },
    { name: "Liaisons frigorifiques et évacuation condensats", minutes: 180 }, { name: "Mise en service", minutes: 60 } ] },
  { id: "heatpump", label: "Pompe à chaleur", materials: ["Pompe à chaleur", "Ballon tampon", "Circulateur", "Vannes et raccords", "Calorifuge"], tasks: [
    { name: "Dépose de l'ancienne chaudière", minutes: 240 }, { name: "Pose de l'unité extérieure", minutes: 240 }, { name: "Raccordements hydrauliques", minutes: 360 },
    { name: "Raccordement électrique", minutes: 120 }, { name: "Mise en service et réglages", minutes: 120 } ] },
  { id: "painting", label: "Peinture", materials: ["Peinture murs / plafonds", "Sous-couche", "Enduit de rebouchage", "Bandes de masquage", "Bâches"], tasks: [
    { name: "Protection des sols et mobilier", minutes: 60 }, { name: "Rebouchage et ponçage", minutes: 180 }, { name: "Sous-couche", minutes: 150 },
    { name: "Peinture 2 couches murs", minutes: 300 }, { name: "Peinture plafond", minutes: 180 }, { name: "Finitions et nettoyage", minutes: 90 } ] },
  { id: "drywall", label: "Plâtrerie", materials: ["Plaques de plâtre BA13", "Rails et montants", "Vis", "Bandes à joint", "Enduit à joint"], tasks: [
    { name: "Traçage et pose des rails", minutes: 120 }, { name: "Pose des plaques", minutes: 300 }, { name: "Bandes et enduit des joints", minutes: 240 }, { name: "Ponçage", minutes: 120 } ] },
  { id: "insulation", label: "Isolation", materials: ["Laine minérale", "Pare-vapeur", "Adhésif étanche", "Fourrures"], tasks: [
    { name: "Pose de l'isolant", minutes: 300 }, { name: "Pose du pare-vapeur", minutes: 120 }, { name: "Traitement des points singuliers", minutes: 90 } ] },
  { id: "flooring", label: "Sols", materials: ["Carrelage", "Colle et joints", "Parquet / stratifié", "Sous-couche", "Plinthes"], tasks: [
    { name: "Préparation du support", minutes: 180 }, { name: "Pose du revêtement", minutes: 420 }, { name: "Joints", minutes: 120 }, { name: "Pose des plinthes", minutes: 90 } ] },
  { id: "outdoor", label: "Extérieur", materials: ["Terrasse bois / composite", "Plots et lambourdes", "Clôture", "Gravier / terre"], tasks: [
    { name: "Terrassement et préparation", minutes: 300 }, { name: "Pose de la structure", minutes: 240 }, { name: "Pose du revêtement extérieur", minutes: 360 }, { name: "Finitions et nettoyage", minutes: 90 } ] },
];

export const categoryLabel = (id: string): string => LIBRARY.find((c) => c.id === id)?.label ?? "";
export const getCategory = (id: string): LibraryCategory | undefined => LIBRARY.find((c) => c.id === id);
/** Temps moyen d'une catégorie (minutes), arrondi. */
export const averageMinutes = (c: LibraryCategory): number => Math.round(c.tasks.reduce((s, t) => s + t.minutes, 0) / c.tasks.length);
