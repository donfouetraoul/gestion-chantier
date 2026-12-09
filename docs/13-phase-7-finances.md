# Phase 7 — Gestion financière

## Objectifs
Donner à l'administrateur (Djince, et vous) une vue claire de l'argent : chiffre d'affaires, encaissements, coûts matériaux et main d'œuvre, marge réelle et rentabilité, par projet et au global.

## Définitions (tous les montants sont TTC, la TVA n'est pas séparée)
- **Chiffre d'affaires (CA)** = montant facturé TTC du projet.
- **Encaissé** = acompte + échéances marquées « payées » + revenus complémentaires saisis.
- **Reste à encaisser** = CA − encaissé (jamais négatif).
- **Coût matériaux** = dépenses « Matériaux » + fournisseurs rattachés au projet (équipe externe).
- **Coût main d'œuvre** = dépenses « Main d'œuvre » + intervenants externes rattachés au projet (montants TTC prévus).
- **Autres coûts** = déplacements, outillage, autres.
- **Coûts engagés** = matériaux + main d'œuvre + autres.
- **Marge réelle** = CA − coûts engagés ; **Rentabilité** = marge / CA.
- **Trésorerie** = encaissé − décaissé (dépenses saisies + rémunérations cochées « payé »).
- Les dépenses générales (hors projet) sont listées à part et ne diminuent pas les marges des projets.
- Le matériel prévu au devis (champ de la Phase 6b) est comparé au matériel réellement dépensé.

## Fonctionnalités
- Menu **Finances** (administrateur et super admin) : indicateurs globaux, résultat par projet (accordéons), écritures par projet, dépenses générales.
- Ajout / modification / suppression d'une **dépense** ou d'un **revenu** (projet, catégorie, date, montant TTC, libellé), menu ⋮.
- **Export CSV** de toutes les écritures (séparateur « ; », virgule décimale : s'ouvre dans Excel).
- Suppression d'un projet : ses écritures sont supprimées aussi.

## Sécurité
Collection `transactions` lisible et modifiable par l'administrateur uniquement, avec validation : type revenu/dépense, catégories autorisées, montant > 0, date, libellé ≤ 120 caractères, revenu obligatoirement rattaché à un projet. Chef de chantier et intervenant n'ont aucun accès.

## Tests
177 tests passent (tsc, build OK) : calculs de marge, validation, CSV, page Finances (droits, affichage, ajout, suppression). Règles : section « Phase 7 » de `tests/rules/firestore.rules.test.ts` écrite mais **non exécutée** (émulateur indisponible dans l'environnement de développement).

## Limites assumées
- Le coût des intervenants **avec compte** (taux horaire × heures) n'est pas encore compté : la saisie des heures n'existe pas encore. Leur coût peut être saisi en dépense « Main d'œuvre ».
- Les frais de maintenance (2 %) seront prélevés et suivis en Phase 8.
- Les graphiques viendront avec le tableau de bord (Phase 11).

## Recette
1. Projet avec facturé 10 000 €, acompte 3 000 €, échéance payée 4 000 € : Encaissé 7 000 €, reste 3 000 €.
2. Rattacher un électricien (3 000 € TTC) et ajouter une dépense matériaux 2 000 € : marge 5 000 €, rentabilité 50 %.
3. Cocher « payé » sur l'électricien : la trésorerie baisse de 3 000 €.
4. Ajouter un revenu complémentaire : l'encaissé augmente.
5. Ajouter une dépense générale : elle apparaît dans « Dépenses générales » et pas dans les marges.
6. Export CSV : ouvrir dans Excel, colonnes lisibles.
7. Chef de chantier / intervenant : menu Finances absent, accès direct refusé.
