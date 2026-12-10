import type { MetadataRoute } from "next";

export const dynamic = "force-static";
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/`,
    name: "Chantier Djince",
    short_name: "Chantiers",
    description: "Gestion de chantiers, équipes, finances et contrats d'entretien.",
    lang: "fr",
    start_url: `${base}/dashboard/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#c2410c",
    categories: ["business", "productivity"],
    shortcuts: [
      { name: "Tableau de bord", short_name: "Accueil", url: `${base}/dashboard/`, icons: [{ src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" }] },
      { name: "Mes tâches", short_name: "Tâches", url: `${base}/tasks/`, icons: [{ src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" }] },
      { name: "Entretien", short_name: "Entretien", url: `${base}/maintenance/`, icons: [{ src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" }] },
    ],
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
