# Phase 6 — Tâches, bibliothèque métier, photos, commentaires, « Mes tâches »

## Objectifs
Détailler le travail dans chaque pièce : tâches suivies par statut, affectées à des intervenants, avec photos et commentaires, et faire remonter automatiquement l'avancement (pièce terminée, puis projet terminé).

## Fonctionnalités
- Tâche : nom, description, catégorie métier, priorité (basse/normale/haute/urgente), intervenants (membres du projet), temps estimé, temps réel, date prévue, statut À faire / En cours / Bloquée (motif obligatoire) / Terminée.
- Menu ⋮ et accordéon : Modifier, Dupliquer, Supprimer (chef et admin).
- Bibliothèque métier intégrée (9 métiers : électricité, plomberie, climatisation, pompe à chaleur, peinture, plâtrerie, isolation, sols, extérieur) avec tâches prédéfinies, durées moyennes et matériaux courants. Ajout de plusieurs tâches d'un coup.
- Commentaires et photos par tâche (photos compressées ~200 Ko, 20 max par tâche, stockées dans Firestore : aucun service payant).
- Page « Mes tâches » : en retard / aujourd'hui / à venir / sans date / terminées.
- Règles automatiques : toutes les tâches d'une pièce terminées ⇒ pièce terminée ; toutes les pièces terminées ⇒ projet terminé (s'il est « En cours ») ; rouvrir une tâche rouvre la pièce puis le projet. Calcul fait dans le même lot d'écriture, donc cohérent même hors connexion.
- Dupliquer une pièce ou un projet copie aussi les tâches (remises à faire, sans date ni temps réel) ; supprimer en cascade (tâches, commentaires, photos).

## Sécurité (firestore.rules)
- Intervenant : lit les tâches de ses projets et celles qui lui sont affectées ; ne modifie que statut, motif, temps réel de SES tâches ; commente et ajoute des photos sur ses projets ; aucun montant.
- Staff : crée/modifie/supprime avec validation des champs.
- Photos : JPEG uniquement, ≤ 400 000 caractères. Commentaires : 1 à 2000 caractères, non modifiables.
- Un membre peut mettre à jour l'avancement du projet (et rien d'autre) quel que soit son statut.

## Tests
- Unitaires : tests/tasks.test.ts (durées, validation, règles pièce, regroupement, droits, bibliothèque, taille d'image).
- Intégration : tests/rooms-section.test.tsx (tâches, bibliothèque, motif de blocage, droits intervenant).
- Règles : tests/rules/firestore.rules.test.ts (section Phase 6) — écrits mais NON exécutés ici (émulateur Firestore non téléchargeable dans l'environnement de développement).
- Résultat : 145 tests passent, tsc et build OK.

## Recette
1. Admin : ouvrir un projet, une pièce, « + Tâche » → la tâche apparaît « À faire ».
2. « Bibliothèque » → Électricité → cocher 3 tâches → elles sont ajoutées avec leur durée.
3. Affecter une tâche à un intervenant (membre du projet).
4. Intervenant : « Mes tâches » → la tâche apparaît → « En cours » : la pièce passe « En cours ».
5. « Bloquée » sans motif : refusé ; avec motif : affiché.
6. Ajouter une photo (appareil du téléphone) et un commentaire.
7. Terminer toutes les tâches de toutes les pièces : pièces puis projet passent « Terminé ».
8. Rouvrir une tâche : la pièce et le projet repassent « En cours ».
9. Intervenant : ne voit ni le bouton « + Tâche » ni les tâches des autres projets.
10. Mode avion : changer un statut, reconnecter : tout se synchronise.
