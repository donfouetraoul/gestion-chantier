/** Traduit un code d'erreur Firebase Auth en message français lisible. */
export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "E-mail ou mot de passe incorrect.";
    case "auth/user-disabled":
      return "Ce compte a été désactivé. Contactez l'administrateur.";
    case "auth/too-many-requests":
      return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "";
    case "auth/popup-blocked":
      return "La fenêtre Google a été bloquée. Autorisez les fenêtres surgissantes puis réessayez.";
    case "auth/unauthorized-domain":
      return "Domaine non autorisé : ajoutez-le dans Firebase > Authentication > Paramètres > Domaines autorisés.";
    case "auth/operation-not-allowed":
      return "La connexion Google n'est pas activée dans Firebase (Authentication > Méthode de connexion).";
    case "auth/network-request-failed":
      return "Connexion impossible. Vérifiez votre réseau.";
    default:
      return "Une erreur est survenue. Réessayez.";
  }
}
