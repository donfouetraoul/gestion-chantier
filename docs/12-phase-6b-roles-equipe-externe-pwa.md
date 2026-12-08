# Phase 6b — Rôles, équipe externe, base des 2 %, installation mobile

## Rôles
| Rôle | Qui | Droits |
|---|---|---|
| **Super administrateur** | donfouetplatini@gmail.com (propriétaire) | Tout ce que fait l'administrateur + paramètres de l'application (pourcentage de maintenance) + attribution du rôle super admin |
| **Administrateur** | makendyfrance@gmail.com (Djince, chef de chantier) | Crée projets, pièces, tâches, clients, montants, équipe externe, accès des utilisateurs ; voit les finances |
| Chef de chantier (optionnel) | invité | Projets, pièces, tâches, équipe externe (annuaire) ; aucun montant |
| Intervenant | invité | Seulement ses projets/tâches ; aucun montant |

- Les deux adresses sont écrites **dans `firestore.rules`** (fonctions `isOwnerEmail` et `isBossEmail`) : à la première connexion Google, le profil se crée tout seul avec le bon rôle (e-mail vérifié exigé). Plus aucun mot à remplacer dans le fichier.
- Un administrateur ne peut ni voir modifier ni désactiver le compte du super admin, ni se donner ce rôle.

## Équipe externe (sans accès à l'application)
- Menu **Équipe externe** : annuaire d'intervenants et de fournisseurs (nom, métier, téléphone, e-mail, notes), archivage.
- Dans un **projet** (administrateur) : rattacher une personne avec une **mission** et un **montant forfaitaire TTC** (pas de taux horaire), case « payé », totaux prévu / payé / reste. Création rapide d'une nouvelle personne depuis le projet.
- Les tâches peuvent être affectées à ces personnes (suivi) ; elles ne se connectent pas.
- Sécurité : annuaire sans montants (staff) ; **montants dans `projectExternals`, lisibles par l'administrateur uniquement**.

## Frais de maintenance : base de calcul
Base = montant **TTC facturé** − **matériel TTC** (uniquement si « matériel inclus »). Frais = base × pourcentage (2 % par défaut, modifiable par le super admin). Nouveau champ « Dont matériel fourni, TTC » dans la finance du projet ; l'écran projet affiche la base. Le prélèvement automatique à « Facturé » et le compte « Maintenance Application » arrivent en Phase 8.

## Installation sur mobile
- Bouton **Installer l'application** (page de connexion + en-tête) : Android/Chrome = installation en un clic ; iPhone = explication Safari (Partager → Sur l'écran d'accueil) ; masqué si déjà installée.
- Manifeste, icônes (192/512/180) et service worker (ouverture hors ligne) servis par l'application elle-même : **aucun dossier `public` à déposer**.

## Tests
163 tests passent (tsc, build OK). Règles : section « Phase 6b » de `tests/rules/firestore.rules.test.ts` écrite mais **non exécutée** (émulateur indisponible dans l'environnement de développement).

## Recette
1. Djince se connecte avec makendyfrance@gmail.com : accès direct, rôle « Administrateur ».
2. Vous vous connectez avec donfouetplatini@gmail.com : « Super administrateur », menu Paramètres visible, pas chez Djince.
3. Djince crée un projet, des pièces, saisit montant TTC et matériel : la base des 2 % s'affiche.
4. Équipe externe : ajouter un électricien et un fournisseur ; les rattacher au projet avec un montant TTC ; cocher « payé ».
5. Affecter une tâche à l'électricien externe : son nom apparaît sur la tâche.
6. Un intervenant invité ne voit ni « Équipe externe » ni aucun montant.
7. Android : bouton Installer → l'app s'installe. iPhone : le bouton affiche le mode d'emploi.
