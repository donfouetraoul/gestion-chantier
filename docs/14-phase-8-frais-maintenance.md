# Phase 8 — Frais de maintenance application

## Objectifs
Calculer, tracer et suivre les frais de maintenance de l'application (2 % par défaut, modifiable) dus au super administrateur, avec un compte « Maintenance Application », le détail par projet et un historique complet.

## Règle de calcul
**Frais = (montant TTC facturé − matériel fourni TTC, si le projet inclut le matériel) × pourcentage.**
Exemple : 10 000 € TTC, dont 3 000 € de matériel, taux 2 % → base 7 000 € → frais 140,00 €.

## Fonctionnement
- **Déclencheur** : passage du projet à « Facturé » (action réservée à l'administrateur). Le projet change de statut et l'écriture de frais est créée dans le **même lot** : les deux réussissent ou aucun.
- **Annulation** : si le projet quitte « Facturé » (retour à « Terminé »), une écriture d'annulation du solde est ajoutée.
- **Recalcul** (super admin) : sur un projet facturé, recalcule avec les montants et le taux actuels ; l'écart est ajouté au journal.
- **Règlement** (super admin) : enregistre un paiement reçu ; le compte affiche cumul, réglé et reste dû.
- **Pourcentage** (super admin, menu Paramètres) : valeur de 0 à 100 avec 2 décimales. Il s'applique aux prochains projets facturés ; l'historique n'est jamais réécrit (utiliser « Recalculer » pour appliquer un nouveau taux à un projet déjà facturé).
- **Journal en ajout seulement** : chaque écriture garde le détail (TTC, matériel, base, taux). Export CSV.
- Les frais des **contrats d'entretien** utiliseront le même journal en Phase 9 (type « contrat » déjà prévu).

## Sécurité
- Lecture : administrateur et super admin. Chef de chantier et intervenants : aucun accès.
- Les règles Firestore **recalculent la charge** à partir du projet (statut « Facturé »), de ses montants (TTC, matériel) et du taux en vigueur : l'administrateur ne peut pas enregistrer un montant différent.
- Journal non modifiable ni supprimable. Règlements et recalculs : super admin uniquement.
- Limite honnête : une annulation ne peut pas être comparée automatiquement au solde par les règles ; elle exige que le projet ne soit plus « Facturé », et reste visible dans l'historique pour contrôle.

## Corrections liées
- **Navigation mobile** : bouton « Plus » pour atteindre Finances, Frais appli et Accès (ils étaient hors de la barre sur téléphone).

## Tests
209 tests passent (calculs, pourcentage, solde, historique, CSV, pages Frais appli et Paramètres, droits, menu mobile). Règles : section « Phase 8 » écrite mais **non exécutée** (émulateur indisponible dans l'environnement de développement).

## Recette
1. Super admin : Paramètres → taux 2 %. Administrateur : pas de menu Paramètres.
2. Projet 10 000 € TTC avec matériel inclus 3 000 € : passer Terminé puis **Facturé** → Frais appli affiche 140,00 € avec le détail 10 000 − 3 000 = 7 000 × 2 %.
3. Repasser le projet à Terminé : écriture d'annulation, solde 0.
4. Refacturer, puis modifier le taux à 3 % : l'ancien frais ne change pas ; « Recalculer » ajoute l'écart.
5. Super admin : enregistrer un règlement de 50 € : le reste dû baisse.
6. Administrateur : ni règlement, ni recalcul.
7. Export CSV ouvert dans Excel.
8. Téléphone : bouton « Plus » → Finances, Frais appli, Accès.

## Évolution du 2026-12-11 : emplacement et mode de facturation
- L'onglet « Frais appli » est supprimé : le contenu est dans **Paramètres** (visible administrateur en consultation ; super admin : réglages, règlements, recalcul). L'ancienne adresse /fees redirige vers Paramètres.
- **Mode de facturation** (super admin) : *Pourcentage* (comportement d'origine), *Forfait mensuel* ou *Forfait annuel* (montant TTC + premier mois facturé).
  - En forfait, plus aucun pourcentage n'est calculé sur les projets facturés ni sur les échéances de contrat.
  - Chaque période due (mois « AAAA-MM » ou année « AAAA ») est inscrite automatiquement au journal à l'ouverture de Paramètres, une seule fois (identifiant fixe `f_<période>`), y compris les périodes manquées.
  - Changer de mode ne modifie jamais les écritures passées.
- Règles Firestore : réglages `feeMode`, `feeFlatAmount`, `feeStart` ; écriture d'un forfait contrôlée (montant = forfait en vigueur, identifiant, mode) ; frais en pourcentage refusés en mode forfait. **Republier firestore.rules.**
