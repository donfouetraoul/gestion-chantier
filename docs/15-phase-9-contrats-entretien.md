# Phase 9 — Contrats d'entretien

## Objectifs
Suivre les contrats d'entretien des clients (équipement, adresse, technicien, fréquence), planifier les interventions, encaisser les échéances et inscrire automatiquement les frais de maintenance (2 %) sur chaque échéance encaissée.

## Fonctionnalités
- Page **Entretien** (menu) : onglets « Interventions » (à faire, avec badge « En retard ») et « Contrats » (personnel uniquement).
- **Nouveau contrat** (administrateur ou chef de chantier) : client, équipement, adresse (préremplie depuis le client), technicien, fréquence annuelle ou mensuelle, date de la 1re intervention. La 1re intervention est créée en même temps.
- **Tarifs** (administrateur seul) : prix annuel TTC, paiement annuel, mensuel (12 fois, le reste de la division sur la 1re) ou échéancier personnalisé (total des lignes = prix annuel).
- **Clôture d'une intervention** (technicien affecté ou personnel) avec rapport : l'intervention passe à « Réalisée » et la suivante est planifiée dans le MÊME lot d'écriture (date + 1 an ou + 1 mois). Contrat terminé ou archivé : pas de suivante.
- **Encaisser une échéance** (administrateur) : l'échéance est marquée payée et les frais (TTC × %) sont inscrits au grand livre dans le même lot. Identifiant fixe `c_<contrat>_<échéance>` : impossible de compter deux fois. Une échéance encaissée ne peut plus être annulée (erreur : ajustement par le super administrateur, Phase 8). Les tarifs d'un contrat déjà encaissé sont figés.
- Mettre fin / réactiver / archiver / supprimer (suppression : administrateur). Fin ou archivage annule les interventions à venir.
- Changer de technicien réaffecte les interventions encore prévues.

## Architecture
- `src/lib/contracts.ts` : logique pure (dates, échéancier, validation, chaînage).
- `src/lib/contractsDb.ts` : Firestore (lots d'écriture).
- `src/components/ContractForm.tsx`, `src/app/(app)/maintenance/page.tsx`.
- Collections : `maintenanceContracts`, `contractFinance` (admin), `maintenanceInterventions`, `maintenanceLedger` (sourceType `contract`).
- Un technicien ne lit que ses contrats et interventions (requêtes filtrées sur `technicianId`).

## Règles Firestore modifiées (à republier)
- Grand livre : charge de contrat valide si identifiant `c_<contrat>_<échéance>`, montant ≤ prix annuel, pourcentage en vigueur, matériel = 0.
- Interventions : un technicien ne peut créer la suivante que si l'intervention précédente (la sienne, même contrat) est « done » dans le même lot.

## Tests
- Unitaires `tests/contracts.test.ts` (dates fin de mois/bissextile, échéancier, chaînage).
- Intégration `tests/maintenance-page.test.tsx` (technicien, clôture, encaissement, chef sans montants, création).
- Règles `tests/rules/firestore.rules.test.ts` : écrits mais NON exécutés (émulateur indisponible).
- Total : 234 tests passent.

## Recette
1. Admin : Entretien → Nouveau contrat (client, équipement, technicien, date, prix 480 €) → la fenêtre se ferme, contrat visible, 1 intervention prévue.
2. Technicien : voit l'intervention, la clôture avec rapport → message « prochaine planifiée le … ».
3. Admin : Contrats → déplier → Encaisser → Frais appli affiche 9,60 € (2 %).
4. Chef de chantier : aucun tarif visible.
