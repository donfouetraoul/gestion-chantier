/** Message clair pour une erreur Firebase (droits refusés = règles Firestore pas republiées). */
export function dbErrorMessage(e: unknown, action = "Action"): string {
  const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
  if (code.includes("permission-denied")) {
    return `${action} refusée par Firebase (permission-denied). Publiez les dernières règles : console Firebase → Firestore → Règles → Publier.`;
  }
  if (code.includes("unavailable")) return `${action} impossible : pas de connexion. Réessayez.`;
  return `${action} impossible${code ? ` (${code})` : ""}.`;
}
