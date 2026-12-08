# 07 — Phase 2 : Gestion des utilisateurs

## Objectifs
L'administrateur gère toute l'équipe depuis l'application : qui a accès, avec quel rôle, quel taux horaire. Chacun gère son propre profil.

## Fonctionnalités
- **Invitation à l'avance** : l'admin saisit une adresse Google + un rôle ; à sa première connexion la personne entre directement (aucune validation à faire).
- **Demandes d'accès** (déjà en Phase 1) : Autoriser avec rôle / Refuser.
- **Fiche utilisateur** (accordéon + menu ⋮) : nom, téléphone, rôle, **taux horaire (€/h)**, activation/désactivation.
- **Recherche et filtres** : texte (nom, e-mail, téléphone), rôle, statut ; tri alphabétique.
- **Mon profil** (clic sur son nom en haut) : nom et téléphone ; rôle et e-mail en lecture seule.
- Barre du bas mobile : n'affiche que les modules livrés (l'admin retrouve « Accès » sur iPhone).

## Architecture
| Élément | Détail |
|---|---|
| `invitations/{email}` | email, role, invitedBy, createdAt — lisible par l'admin et par la personne concernée |
| `userRates/{uid}` | hourlyRate en **centimes** (0–100 000), **admin uniquement** (jamais visible d'un chef ou d'un intervenant) |
| Règles | création du profil : admin, propriétaire, **ou invité avec exactement le rôle de l'invitation** ; admin ne modifie que role/active/nom/téléphone ; nom 1–80 car., téléphone ≤ 30 |
| Anti-verrouillage | l'admin ne peut ni se rétrograder ni se désactiver ; rôle propre non modifiable |
| Code | `src/lib/users.ts` (fonctions pures), `src/lib/access.ts` (Firestore), pages `users` et `profile` |

## Tests (45 au total, tous verts)
- Unitaires `tests/users.test.ts` : conversion €↔centimes (virgule, flottants, bornes), e-mail, téléphone, filtres/tri.
- Intégration `tests/users-page.test.tsx` : demandes (autoriser/refuser), invitation (e-mail invalide, déjà utilisateur, valide → minuscules), fiche (taux invalide refusé, rôle+taux enregistrés), filtres, impossibilité d'agir sur soi-même.
- Intégration `tests/require-auth.test.tsx` : comptes sans profil/désactivés/rôles.
- Règles Firestore `tests/rules/` (+ 8 scénarios : invitation, élévation de rôle refusée, profil validé, taux horaire) — **à exécuter avec l'émulateur, non exécutés ici**.

## Recette (à jouer)
| # | Scénario | Résultat attendu |
|---|---|---|
| R2.1 | Admin → Accès → « Inviter une personne » : e-mail de Djince + rôle Chef de chantier | Invitation listée « en attente » |
| R2.2 | Djince ouvre l'app (Android), se connecte avec ce compte Google | Entre directement comme Chef de chantier, l'invitation disparaît |
| R2.3 | Inviter un e-mail invalide / une personne déjà inscrite | Messages d'erreur clairs, rien créé |
| R2.4 | Une personne non invitée se connecte | « Demande d'accès envoyée » ; l'admin la voit et l'autorise comme Intervenant |
| R2.5 | Admin ouvre une fiche : saisit un taux « 35,5 » | Sous-titre « 35,50 €/h » ; « abc » refusé |
| R2.6 | Connecté en chef ou intervenant | Pas de menu Accès, aucun taux visible, `/users/` → « Accès refusé » |
| R2.7 | Admin désactive un intervenant connecté | Son écran passe immédiatement à « Compte désactivé » ; réactivation → il revient |
| R2.8 | Admin tente de changer son propre rôle | Champ grisé, pas de menu ⋮ sur sa fiche |
| R2.9 | Tout utilisateur : Mon profil → change son téléphone | Enregistré, visible dans la fiche côté admin |
| R2.10 | Recherche « marc », filtres Rôle / Désactivés | Liste filtrée correctement |
