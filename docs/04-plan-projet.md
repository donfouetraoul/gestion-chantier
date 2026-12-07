# 04 — Plan projet (13 phases, validation à chaque étape)

Chaque phase livre : objectifs, fonctionnalités, architecture, code, tests unitaires, tests d'intégration, scénarios de recette. **Aucune phase n'est lancée sans votre validation.**
MVP testable = fin de la **Phase 6** (on peut déjà gérer clients, projets, pièces, tâches avec photos sur un vrai chantier).

| # | Phase | Livrables principaux | Critère de sortie |
|---|---|---|---|
| 1 | **Architecture + Firebase + Auth** ✅ *livrée* | Projet Next.js statique, Firebase dédié, connexion, rôles, règles de sécurité complètes, composants ⋮ et accordéon, thème clair/sombre | Admin se connecte, intervenant bloqué hors de son périmètre |
| 2 | Gestion utilisateurs | Liste, création (instance secondaire), rôle, activation, taux horaire (admin), profil | Admin crée un chef et un intervenant qui se connectent |
| 3 | Gestion clients | CRUD, recherche, archivage, historique (vide puis alimenté) | Fiche client complète |
| 4 | Gestion projets | CRUD, statuts et transitions, équipe, dates, matériel, ⋮/accordéons | Cycle Brouillon → En cours → Suspendu |
| 5 | Gestion pièces | Types prédéfinis, doublons (Chambre 2), avancement, **règle pièce terminée** | Pièce terminée automatiquement |
| 6 | Gestion tâches + bibliothèque + photos | Tâches, import bibliothèque, commentaires, photos, « Mes tâches », **règle projet terminé**, hors-ligne | **MVP testable** |
| 7 | Gestion financière | Devis/factures/acomptes/échéances, dépenses, heures × taux, marge, rentabilité | Marge d'un projet exacte (jeu de test) |
| 8 | Frais de maintenance | Paramètre %, grand livre, détail projet/contrat, historique, recalcul | 2 % calculé et tracé, % modifiable |
| 9 | Contrats d'entretien | CRUD, échéancier, technicien, clôture ⇒ prochaine intervention | Chaînage automatique vérifié |
| 10 | Notifications | In-app, job GitHub Actions J-7/J-1/J, e-mails gratuits | Réception aux 3 paliers, sans doublon |
| 11 | Dashboard | KPI, graphiques mensuels/annuels, compteur de quotas | Chiffres = jeux de test |
| 12 | PWA Android/iPhone | Manifest, icônes, service worker, installation, hors-ligne, push (option) | Installable sur les deux plateformes |
| 13 | MVP final + production | Revue sécurité, sauvegarde/export Firestore, doc d'exploitation, recette globale | Mise en production validée |

## Stratégie de tests (commune)

- **Unitaires** (Vitest) : logique pure (rbac, statuts, calculs financiers, échéanciers, frais %), composants UI.
- **Intégration** : composants + garde d'accès avec Firebase simulé ; **règles Firestore** via l'émulateur ; scripts Admin SDK contre l'émulateur.
- **Recette** : scénarios pas-à-pas sur téléphone réel (Android + iPhone) avec comptes de test des 3 rôles.
- CI GitHub Actions à chaque push : typecheck, tests, build.

## Décisions que j'attends de vous (non bloquantes pour la Phase 2)

1. Le chef de chantier ne voit-il vraiment aucun montant ? (hypothèse retenue : oui)
2. Base du 2 % : montant **facturé** (hypothèse) ou **encaissé** ? HT ou TTC ?
3. Photos (Phase 6) : hébergeur d'images gratuit tiers (A) ou stockage compressé dans Firestore (B) ?
4. Expéditeur des e-mails (Phase 10) : adresse Gmail dédiée ou compte Brevo ?
