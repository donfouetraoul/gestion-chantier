# 17 — Phase 11 : Tableau de bord

## Objectifs
Une page d'accueil utile à chaque profil : l'essentiel d'un coup d'œil, des graphiques lisibles sur mobile, et pour le super administrateur un compteur d'utilisation. 100 % gratuit, sans bibliothèque de graphiques (SVG maison, plus léger que Recharts).

## Contenu par profil
- **Tous** : « À suivre » — tâches en retard, tâches en cours, entretiens en retard, entretiens sous 7 jours, 3 prochains entretiens (cartes cliquables vers la page concernée). Un technicien ne voit que ses tâches et ses entretiens.
- **Chef de chantier, administrateur, super administrateur** : projets par statut (hors archivés), toutes les tâches.
- **Administrateur et super administrateur** (montants TTC, projets non archivés) : chiffre d'affaires, encaissé, reste à encaisser, marge réelle et en %, trésorerie ; graphique revenus/dépenses **par mois** (choix de l'année) ou **par année** ; répartition des coûts (matériaux / main d'œuvre / autres) ; compte Maintenance Application (cumulés, réglé, reste dû).
- **Super administrateur** : « Utilisation (indicatif) » — nombre de documents par collection, calculé à la demande (bouton « Calculer »), avec rappel des quotas gratuits Firebase (1 Gio, 50 000 lectures et 20 000 écritures par jour). Les chiffres exacts sont dans la console Firebase (Firestore → Utilisation). Les photos de tâches ne sont pas comptées.

## Précisions de lecture
- Le graphique reprend les **écritures saisies** dans Finances (revenus complémentaires et dépenses), par date. Le chiffre d'affaires facturé et les échéances de projets sont dans les cartes, pas dans le graphique (ils n'ont pas de date d'encaissement).
- Les chiffres des cartes sont ceux de la page Finances (même calcul).

## Graphiques
Palette validée (écart pour daltoniens et contraste, clair et sombre) : bleu = revenus, orange = dépenses, vert d'eau = autres. Légende, détail au toucher/survol/clavier, bouton « Voir en tableau » (alternative texte), axes recessifs.

## Architecture
`src/lib/dashboard.ts` (logique pure), `src/components/charts/BarChart.tsx` et `StackBar.tsx`, `src/lib/usageDb.ts`, `watchAllTasks` dans `tasksDb.ts`, page `src/app/(app)/dashboard/page.tsx`, variables de couleurs dans `globals.css`. Aucune règle Firestore modifiée.

## Tests
`tests/dashboard.test.ts`, `tests/bar-chart.test.tsx`, `tests/dashboard-page.test.tsx` (rôles, comptages, graphique mois/année, compteur à la demande). Rendu visuel du graphique contrôlé sur une image.

## Recette
1. Administrateur : les cartes Finances correspondent à la page Finances ; basculer Par mois / Par année ; « Voir en tableau ».
2. Chef de chantier : projets par statut, aucun montant. Technicien : ses tâches uniquement.
3. Super administrateur : ouvrir « Utilisation (indicatif) » → Calculer.
