# 05 — Phase 1 : Architecture, Firebase, Auth

## Objectifs
Socle technique indépendant et sécurisé : application installable plus tard en PWA, connexion, rôles, règles de sécurité, déploiement gratuit.

## Fonctionnalités livrées
- Next.js 16 (export statique) + React + TypeScript strict + Tailwind 4
- Connexion e-mail/mot de passe, « mot de passe oublié » (réponse anti-énumération), messages d'erreur en français
- Profil et rôle lus en **temps réel** dans `users/{uid}` ; états : chargement, non configuré, déconnecté, **compte non activé**, **compte désactivé**, actif
- Garde de routes par rôle (`RequireAuth`, `canAccessPath`) et navigation filtrée (barre latérale desktop, barre du bas mobile)
- Thème clair / sombre / auto sans flash
- Composants communs **KebabMenu (⋮)** et **Accordion**
- Cache hors-ligne Firestore activé
- `firestore.rules` complet pour toutes les collections, `firebase.json`, émulateurs
- Script `bootstrap-admin` (premier admin + réglage Maintenance à 2 %)
- CI GitHub Actions

## Architecture
```
src/app            pages (login, (app)/dashboard…) — export statique
src/components     AuthProvider, RequireAuth, AppShell, ThemeProvider, ui/KebabMenu, ui/Accordion
src/lib/auth       rbac.ts (permissions/routes), profile.ts (validation zod), errors.ts
src/lib/firebase   config.ts (pur, testable), client.ts (init unique, émulateurs, cache hors-ligne)
firestore.rules    sécurité (source de vérité)
scripts/           bootstrap-admin.mjs
tests/             unitaires + intégration ; tests/rules = règles (émulateur)
```

## Mise en route (≈ 15 min, gratuit, sans carte bancaire)
1. https://console.firebase.google.com → **Ajouter un projet** (nom dédié, ex. `chantier-djince`) ; Google Analytics : désactiver. **Rester sur le plan Spark.**
2. **Authentication** → Commencer → fournisseur **E-mail/Mot de passe** → activer. *(Ne pas désactiver la création de comptes : elle sert à la Phase 2 ; les règles protègent déjà les données.)*
3. **Firestore Database** → Créer → **mode production** → région `eur3` (Europe).
4. **Paramètres du projet** → Vos applications → **Web `</>`** → copier la config dans `.env.local` (modèle : `.env.example`). Ne cochez pas « Firebase Hosting » ici.
5. `npm install`
6. `npx firebase login` puis `cp .firebaserc.example .firebaserc` (mettre votre ID) puis `npx firebase deploy --only firestore`
7. Paramètres du projet → **Comptes de service** → *Générer une nouvelle clé privée* → l'enregistrer en `serviceAccount.json` à la racine (**ignoré par Git**).
8. `GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json npm run bootstrap-admin -- --email vous@exemple.fr --name "Djince"` → note le mot de passe temporaire affiché.
9. `npm run dev` → http://localhost:3000 → connexion.
10. Mise en ligne : `npm run deploy` (build statique + Hosting + règles) → `https://<id>.web.app`.

## Tests
| Type | Fichier | Couverture |
|---|---|---|
| Unitaires | `tests/rbac.test.ts` | matrice des permissions, navigation par rôle, accès direct par URL |
| Unitaires | `tests/profile.test.ts` | validation du profil, messages d'erreur, config Firebase, thème |
| Unitaires UI | `tests/ui.test.tsx` | menu ⋮ (ouverture, Échap, clic extérieur, aria), accordéon |
| Intégration | `tests/require-auth.test.tsx` | déconnecté → login, sans profil, désactivé, intervenant refusé sur /finance, admin accepté |
| Règles Firestore | `tests/rules/firestore.rules.test.ts` | ≈ 30 scénarios (anonyme, inactif, auto-promotion, isolation financière, périmètre intervenant, validation %) — `npm run test:rules` (émulateur requis, Java) |
Commandes : `npm test` · `npm run lint` (typecheck) · `npm run build` · `npm run test:rules`.

## Scénarios de recette (à jouer sur votre téléphone)
| # | Scénario | Résultat attendu |
|---|---|---|
| R1 | Ouvrir l'URL, se connecter avec le compte admin | Tableau de bord, nom + « Administrateur » en en-tête |
| R2 | Mauvais mot de passe | « E-mail ou mot de passe incorrect. » (même message si l'e-mail n'existe pas) |
| R3 | « Mot de passe oublié » avec votre e-mail | Message neutre + e-mail de réinitialisation reçu |
| R4 | Créer à la main (console) un compte Auth sans profil, s'y connecter | « Compte non activé », aucune donnée accessible |
| R5 | Mettre `active: false` sur un profil (console) pendant qu'il est connecté | Bascule immédiate sur « Compte désactivé » |
| R6 | Avec un profil `worker`, ouvrir `/finance/` dans l'URL | « Accès refusé » ; menu sans Finances/Utilisateurs/Paramètres |
| R7 | Basculer clair/sombre, recharger | Choix conservé, pas de flash blanc |
| R8 | Affichage sur téléphone puis tablette puis PC | Barre du bas (mobile) / barre latérale (≥ 768 px), pas de défilement horizontal |
| R9 | Menu ⋮ et accordéon de l'exemple du tableau de bord | S'ouvrent/ferment, Échap et clic extérieur ferment le menu |
| R10 | Se déconnecter | Retour à l'écran de connexion, tableau de bord inaccessible |
| R11 | `npm run deploy` | Application accessible sur `https://<id>.web.app` |

## Limites connues de la Phase 1
Pas encore de service worker (hors-ligne complet au chargement = Phase 12). Les entrées de menu des phases futures sont grisées. Les tests de règles nécessitent l'émulateur Firestore (non exécutable dans mon environnement : voir compte rendu).
