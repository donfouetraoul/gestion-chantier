# 09 — Phase 4 : Gestion des projets

## Objectifs
Créer et suivre les chantiers : client, adresse, dates, statut, équipe, matériel, et (administrateur seul) montants, acompte et échéances.

## Fonctionnalités
- **Liste** : recherche (projet, client, ville, rue), filtre par statut, « Archivés », tri du plus récent au plus ancien, badges de statut colorés et **« En retard »** (fin prévue dépassée sur un chantier non terminé).
- **Fiche** (accordéon + menu ⋮ Modifier / Dupliquer / Archiver / Supprimer) : client, adresse cliquable (Maps), dates (début, fin prévue, fin réelle), matériel inclus ou non, équipe, notes, barre d'avancement (alimentée par les Phases 5-6).
- **Statuts** : Brouillon → Planifié → En cours ↔ Suspendu → Terminé → Facturé. Dates automatiques : passage « En cours » = début du jour si vide ; « Terminé » = fin réelle du jour ; réouverture efface la fin réelle.
- **Équipe** : cases à cocher parmi les utilisateurs actifs ; l'intervenant ne voit que **ses** projets (« Mes projets », lecture seule).
- **Finances (admin seul)** : montant facturé, acompte reçu, échéances (date, montant, payée) ; contrôles : acompte ≤ facturé, total acompte + échéances ≤ facturé ; résumé reçu / reste à encaisser / non échéancé.
- **« Facturé » réservé à l'administrateur**, à l'entrée comme à la sortie (c'est un acte financier ; il déclenchera les frais de maintenance en Phase 8).
- Suppression (admin) : projet **et** ses montants, avec confirmation.

## Architecture
- `projects/{id}` : name, clientId, clientName (copie pour l'affichage aux intervenants qui ne lisent pas les clients), adresse, status, dates `AAAA-MM-JJ`, materialIncluded, notes, memberIds, managerIds, progress, archived…
- `projectFinance/{id}` (admin) : billedAmount, depositAmount (centimes), installments[{dueDate, amount, paid}].
- Règles : validation complète (statut, client obligatoire, champs connus uniquement, tailles) ; « invoiced » admin seul ; finance validée (nombres ≥ 0, acompte ≤ facturé) ; l'intervenant ne peut lister que `memberIds array-contains uid`.
- Code : `lib/projects.ts` (logique pure), `lib/money.ts`, `lib/projectsDb.ts`, `ProjectForm`, page `projects`.
- Enregistrement projet + finance en **une seule opération** (writeBatch) : jamais l'un sans l'autre.

## Tests (90 au total, verts)
- `projects.test.ts` : dates, transitions par rôle, dates automatiques, retard, validations, nettoyage des champs (aucun champ interne vers Firestore), montants, finance, filtres, lecture robuste.
- `projects-page.test.tsx` : état vide, création (obligatoires, adresse du client, responsables), chef sans aucune donnée financière, admin (rejet acompte > facturé puis envoi en centimes), résumé financier, statut avec date auto, retard + filtres, dupliquer/archiver/supprimer, intervenant en lecture seule.
- Règles (`tests/rules`, + 5 scénarios) : écrits, **à exécuter avec l'émulateur (non exécutés ici)**.

## Recette
| # | Scénario | Attendu |
|---|---|---|
| R4.1 | Projets → Nouveau projet, valider vide | Messages « nom obligatoire », « choisissez un client » |
| R4.2 | Créer un projet, client Dupont | Adresse pré-remplie avec celle du client |
| R4.3 | Affecter un intervenant, enregistrer | Apparaît dans la fiche (équipe) |
| R4.4 | Admin : facturé 10 000, acompte 3 000, 2 échéances | « Reste à encaisser » correct ; acompte > facturé refusé |
| R4.5 | Chef de chantier : ouvrir un projet / Modifier | Aucun montant, aucun bloc Finances |
| R4.6 | Planifié → En cours → Terminé | Date de début puis de fin réelle automatiques |
| R4.7 | Chef sur un projet Terminé | Pas de bouton « Facturé » ; admin : oui |
| R4.8 | Fin prévue dans le passé, projet En cours | Badge « En retard » |
| R4.9 | Intervenant : liste | Uniquement ses projets, lecture seule |
| R4.10 | ⋮ Dupliquer / Archiver / Supprimer (admin) | Copie en brouillon ; archivé masqué ; suppression confirmée |
| R4.11 | Client → fiche → Projets | Le projet apparaît dans l'historique du client |

## Limites connues
Duplication sans les pièces (Phase 5). La suppression d'un projet ne supprime pas encore pièces/tâches (cascade ajoutée en Phase 5).
