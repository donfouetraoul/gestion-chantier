# 02 — Schéma Firestore

Conventions : ids auto sauf mention ; dates = `Timestamp` ; montants = nombres en centimes (entiers) ; `createdAt/updatedAt/createdBy` partout ;
`archived: boolean` au lieu de supprimer. **Les montants vivent dans des collections séparées, lisibles par l'admin seul** (les règles Firestore s'appliquent par document).

## Collections

| Collection | Doc id | Champs principaux | Lecture | Écriture |
|---|---|---|---|---|
| `users` | uid Auth | email, displayName, role (`admin`/`manager`/`worker`), active, phone? | tout compte actif ; soi-même toujours | admin (création/rôle) ; soi (nom, téléphone) ; jamais de suppression |
| `userRates` | uid | hourlyRate (centimes), updatedAt | admin | admin |
| `settings` | `app` | maintenancePercent (0–100, défaut 2), currency, updatedAt | admin | admin |
| `clients` | auto | name, type (particulier/pro), phone, email, address{street,zip,city}, notes, archived | staff | staff ; suppression admin |
| `projects` | auto | clientId, name, address, status, startDate, plannedEndDate, actualEndDate?, materialIncluded, memberIds[], managerIds[], progress(0–100), roomCount, archived | staff ; intervenant si `uid ∈ memberIds` | staff ; intervenant : `status/progress/actualEndDate` (auto) |
| `projectFinance` | projectId | billedAmount, depositAmount, installments[{dueDate,amount,paidAt?}], quoteRef, invoiceRef | **admin** | **admin** |
| `rooms` | auto | projectId, type, label, status, progress, doneCount, totalCount, order, archived | membres du projet + staff | staff ; intervenant : compteurs/statut |
| `tasks` | auto | projectId, roomId, name, description, categoryId, priority, assigneeIds[], estimatedMinutes, actualMinutes, dueDate, status, blockedReason? | membres du projet + staff | staff ; intervenant affecté : `status, blockedReason, actualMinutes` |
| `tasks/{id}/comments` | auto | authorId, text(≤2000), createdAt | membres + staff | auteur / admin |
| `tasks/{id}/photos` | auto | url, provider, uploadedBy, caption?, createdAt | membres + staff | auteur ; staff supprime |
| `libraryCategories` | slug | label, icon, templates[{name,description,avgMinutes}], materials[{name,unit}] | tout compte actif | staff |
| `timeEntries` | auto | userId, taskId, projectId, date, minutes | staff ; soi | soi ; staff |
| `transactions` | auto | kind (`income`/`expense`), category (devis, facture, acompte, matériaux, sous-traitance, location, carburant, divers), projectId?, amount, date, status, note | **admin** | **admin** |
| `maintenanceLedger` | auto | sourceType (`project`/`contract`), sourceId, baseAmount, percent (figé), amount, kind (`accrual`/`adjustment`), createdAt | **admin** | **admin** |
| `maintenanceContracts` | auto | clientId, address, equipment, technicianId, frequency, paymentMode (`annual`/`monthly`/`schedule`), nextDate, status, archived | staff ; technicien affecté | staff ; suppression admin |
| `contractFinance` | contractId | annualPrice, schedule[{dueDate,amount,paidAt?}] | **admin** | **admin** |
| `maintenanceInterventions` | auto | contractId, technicianId, plannedDate, status (`planned`/`done`/`cancelled`), reportNotes, doneAt?, previousId? | staff ; technicien | staff ; technicien (statut, rapport) |
| `notifications` | auto | userId, type, refPath, title, body, dueKey (idempotence), read, readAt, createdAt | destinataire | création : job planifié (Admin SDK) ; destinataire : `read` |

## Index composites prévus (`firestore.indexes.json`, ajoutés au fil des phases)

- `tasks` : (`assigneeIds` array-contains, `status`, `dueDate`) — « mes tâches », retards
- `tasks` : (`projectId`, `roomId`, `order`)
- `projects` : (`archived`, `status`, `startDate`)
- `maintenanceInterventions` : (`status`, `plannedDate`) et (`technicianId`, `status`, `plannedDate`)
- `transactions` : (`date`), (`projectId`, `date`)
- `notifications` : (`userId`, `read`, `createdAt` desc)

## Choix de modélisation

- **Rooms/tasks à plat** (pas en sous-collections de `projects`) : requêtes « mes tâches », « tâches en retard » sans collection group ; l'accès est contrôlé via `projectId` + `memberIds`.
- **Dénormalisation volontaire** : `memberIds` sur le projet, compteurs `doneCount/totalCount` sur la pièce, `progress` sur le projet → listes affichées sans relire toutes les tâches (économie du quota de lectures).
- **Séparation financière** : une même donnée « montant » n'existe jamais dans un document lisible par un intervenant.
- **Historique** : `maintenanceLedger` en ajout seul (les corrections sont de nouvelles lignes).
