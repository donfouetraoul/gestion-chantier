# 08 — Phase 3 : Gestion des clients

## Objectifs
Tenir le carnet de clients de l'entreprise, avec accès rapide au téléphone, à l'e-mail et à l'itinéraire, et préparer l'historique projets/contrats.

## Fonctionnalités
- Liste triée A→Z, recherche (nom, contact, téléphone, e-mail, ville, rue), option « Afficher les archivés ».
- Fiche : particulier ou professionnel (raison sociale + personne à contacter), téléphone, e-mail, adresse (rue, code postal, ville), notes (digicode, accès…).
- Accordéon par client : coordonnées **cliquables** (appel, e-mail, ouverture de l'itinéraire dans Maps), notes, **historique des projets** et **des contrats d'entretien** (se remplit automatiquement aux Phases 4 et 9).
- Menu ⋮ : Modifier · Dupliquer (« X (copie) ») · Archiver/Désarchiver · Supprimer (**administrateur seul**, avec confirmation).
- Accès : administrateur et chef de chantier ; les intervenants n'ont pas accès aux clients.

## Architecture
- `clients/{id}` : name, kind (`individual`/`company`), contactName, phone, email, street, zip, city, notes, archived, createdBy, createdAt, updatedAt. *(Adresse en champs à plat : plus simple à rechercher que l'objet imbriqué prévu en Phase 0.)*
- Règles : staff lit/écrit ; validation (nom 1–120, type, archived booléen, notes ≤ 2000, aucun champ inconnu) ; suppression admin.
- Historique : requêtes `projects` / `maintenanceContracts` filtrées par `clientId` (aucun index composite requis).
- Code : `lib/clients.ts` (logique pure), `lib/clientsDb.ts` (Firestore), `ClientForm`, `ui/Modal`, page `clients`.

## Tests (63 au total, verts)
- Unitaires `clients.test.ts` : validation, normalisation, adresse, lien Maps, lien téléphone, copie, filtres, lecture robuste des documents.
- Intégration `clients-page.test.tsx` : liste vide/triée/archivés, création (nom vide refusé), type professionnel, modifier/dupliquer/archiver, suppression réservée à l'admin avec confirmation, détails cliquables + historique, recherche.
- Règles (`tests/rules`, + 4 scénarios) : **écrits, à exécuter avec l'émulateur (non exécutés ici)**.

## Recette
| # | Scénario | Attendu |
|---|---|---|
| R3.1 | Clients → Nouveau client, valider vide | « Le nom est obligatoire. » |
| R3.2 | Créer un particulier avec téléphone, e-mail, adresse, notes | Apparaît dans la liste |
| R3.3 | Créer un professionnel | Champs raison sociale + contact |
| R3.4 | Déplier la fiche, toucher le téléphone / l'adresse (sur mobile) | Appel / ouverture de Maps |
| R3.5 | ⋮ → Dupliquer | « Nom (copie) » créé |
| R3.6 | ⋮ → Archiver ; cocher « Afficher les archivés » | Disparaît puis réapparaît « archivé » ; Désarchiver |
| R3.7 | Connecté en chef de chantier : ⋮ | Pas de « Supprimer » |
| R3.8 | Connecté en admin : ⋮ → Supprimer → Annuler puis Confirmer | Rien, puis suppression |
| R3.9 | Connecté en intervenant, ouvrir `/clients/` | « Accès refusé », pas de menu Clients |
| R3.10 | Recherche par ville / téléphone | Liste filtrée |
