# 01 — Analyse fonctionnelle et architecture « 100 % gratuit »

## 1. Contrainte structurante : aucun service payant

Vérification faite sur la documentation Firebase (déc. 2026) : sur le plan gratuit **Spark** (aucune carte bancaire),
**Cloud Storage et Cloud Functions ne sont pas disponibles** (ils exigent le plan payant Blaze). Firestore, Auth et Hosting le sont.
L'architecture ci-dessous contourne donc ces deux services sans rien payer.

| Besoin demandé | Service initialement prévu | Solution 100 % gratuite retenue | Compromis |
|---|---|---|---|
| Front PWA | Next.js (SSR) | **Next.js en export statique** (`output: "export"`) — pas de serveur | Pas de SSR (inutile : app privée derrière login) |
| Hébergement | Firebase Hosting | **Firebase Hosting (Spark)** : 10 Go stockage, ~360 Mo/jour de transfert | Si dépassé : repli Cloudflare Pages (gratuit) |
| Authentification | Firebase Auth | **Firebase Auth e-mail/mot de passe** (Spark) | — |
| Base de données | Firestore | **Firestore (Spark)** : 1 Go, quotas journaliers de lectures/écritures | Quota dépassé = blocage jusqu'au lendemain, **jamais de facture** |
| Cloud Functions (statuts auto, calculs, e-mails) | Cloud Functions | (a) **logique dans le client** avec `writeBatch`/transactions ; (b) **tâche planifiée GitHub Actions** + Admin SDK pour notifications et e-mails | Intégrité reposant sur les règles + outil admin « Recalculer » |
| Photos | Firebase Storage | **À trancher en Phase 6** : (A) hébergeur d'images gratuit type Cloudinary, URL stockée dans Firestore ; (B) photos compressées (~150 Ko) stockées dans Firestore | A = service tiers ; B = consomme le 1 Go Firestore (≈ 6 000 photos) |
| E-mails J-7/J-1/J | Functions + service mail | **GitHub Actions (cron quotidien)** + fournisseur SMTP/API à offre gratuite (Brevo ou SMTP Gmail) | Délai possible de quelques minutes ; quotas du fournisseur à confirmer en Phase 10 |
| Notifications in-app | Firestore | **Firestore** (collection `notifications`) | — |
| Push mobile (option) | FCM | **FCM (gratuit)** ; iPhone : PWA installée, iOS ≥ 16.4 | Option Phase 10/12 |
| Graphiques | — | **Recharts** (open source) | — |
| CI | — | **GitHub Actions** | — |

Garantie « zéro facture » : en restant sur Spark sans carte liée, un dépassement de quota **coupe le service concerné** au lieu de facturer.
Estimation de charge (≤ 10 utilisateurs, quelques chantiers) : très largement sous les quotas ; un compteur d'usage sera ajouté au dashboard admin en Phase 11.

## 2. Indépendance vis-à-vis de vos autres projets

Dépôt Git dédié `chantier-djince`, projet GitHub dédié, **nouveau projet Firebase** (ID propre, ex. `chantier-djince-xxxx`), Firestore et Auth propres,
Hosting propre (`<id>.web.app`), aucun partage de clé, de service account, de domaine ni de package avec d'autres apps.

## 3. Hypothèses retenues (à valider)

1. **Mono-entreprise** : une seule société (Djince), pas de multi-tenant. Langue française, devise EUR.
2. **Finances = Administrateur uniquement** (montants projet, taux horaires, dépenses, prix des contrats, compte Maintenance). Le chef de chantier **ne voit aucun montant**.
3. **Frais de maintenance applicative (2 %)** : calculés sur le **montant facturé** d'un projet au passage au statut *Facturé*, et sur chaque **échéance de contrat** (annuelle ou mensuelle). Chaque calcul crée une ligne d'historique figée avec le % appliqué ; modifier le % n'affecte que les calculs futurs. Un ajustement crée une ligne de correction (jamais de modification silencieuse).
4. **Désactivation plutôt que suppression** des utilisateurs (conserve l'historique des affectations).
5. **Suppression** de projets/clients/contrats : réservée à l'admin ; le chef de chantier **archive**.
6. Le chef de chantier voit **tous** les projets ; l'intervenant uniquement ceux où il est affecté.

## 4. Fonctionnalités par module

- **Utilisateurs** : création par l'admin, rôle, activation/désactivation, taux horaire (admin), profil.
- **Clients** : coordonnées complètes, historique des projets et des contrats d'entretien.
- **Projets** : client, adresse, dates (début, fin prévue, fin réelle), statut (Brouillon → Planifié → En cours ↔ Suspendu → Terminé → Facturé), matériel inclus ou non, équipe affectée ; finance (facturé, acompte, échéances) isolée.
- **Pièces** : types prédéfinis (salon, cuisine, chambre, chambre parentale, SdB, WC, garage, véranda, terrasse, jardin, façade, toiture), **plusieurs du même type** (libellé « Chambre 2 »), statut et avancement dérivés des tâches ; **toutes tâches terminées ⇒ pièce terminée** ; **toutes pièces terminées ⇒ projet terminé**.
- **Tâches** : nom, description, catégorie métier, priorité, intervenant(s), temps estimé/réel, date prévue, statut (À faire / En cours / Bloquée / Terminée), photos, commentaires.
- **Bibliothèque métier** : catégories (électricité, plomberie, clim, PAC, peinture, placo, isolation, revêtement, extérieur) avec tâches prédéfinies, matériaux courants, temps moyen ; import en un clic dans une pièce.
- **Finance** : revenus (devis, factures, acomptes, échéances), dépenses (matériaux, sous-traitance, location, carburant, divers), main d'œuvre (heures × taux) ; calculs CA, coût matériaux, coût main d'œuvre, marge réelle, rentabilité %.
- **Maintenance applicative** : % configurable (défaut 2 %), compte cumulé « Maintenance Application », détail par projet/contrat, historique.
- **Contrats d'entretien** : client, adresse, équipement, prix annuel, mode et échéancier de paiement, prochaine intervention, technicien ; **clôture ⇒ création automatique de la suivante**.
- **Notifications** : J-7, J-1, jour J, e-mail + in-app.
- **Dashboard** : CA, marge, dépenses, projets en cours, tâches en retard, entretiens à venir, compte Maintenance ; graphiques mensuels/annuels. Vue simplifiée « Mes tâches » pour l'intervenant.
- **UX** : mobile-first, tablette/desktop, clair/sombre, icônes, **menu ⋮ et accordéon sur tous les éléments** (composants communs livrés dès la Phase 1), actions Modifier / Dupliquer / Archiver / Supprimer.
- **Hors-ligne** : cache Firestore persistant (consultation et saisie sur chantier sans réseau, synchronisation au retour).

## 5. Règles métier clés

| Règle | Mise en œuvre sans Cloud Functions |
|---|---|
| Pièce terminée si toutes ses tâches le sont | À chaque changement de statut d'une tâche : `writeBatch` (tâche + compteurs pièce + statut pièce + statut projet), fonction pure testée unitairement |
| Projet terminé si toutes ses pièces le sont | Idem, même batch |
| Nouvel entretien à la clôture | `writeBatch` : clôture + création de l'intervention suivante (date + 1 an / 1 mois) |
| Frais 2 % | Écriture dans `maintenanceLedger` au passage « Facturé » / à l'échéance, par l'admin (seul acteur financier) |
| Alertes J-7/J-1/J | Job GitHub Actions quotidien (Admin SDK) : crée les `notifications` et envoie les e-mails, idempotent (clé `intervention+palier`) |
| Filet de sécurité | Bouton admin « Recalculer l'avancement / les frais » |

## 6. Risques et limites assumés

- Sans Functions, les champs dérivés (avancement, statuts auto) sont calculés par le client : un intervenant malveillant pourrait forcer un statut sur *son* projet. Mitigation : règles restrictives (champs et valeurs autorisés), outil de recalcul.
- GitHub désactive les workflows planifiés d'un dépôt **public** après 60 jours sans activité : prévoir un dépôt privé ou un commit automatique mensuel.
- Quotas Spark (à surveiller) : 50 000 lectures et 20 000 écritures par jour sur Firestore. Les listes seront paginées et les compteurs dénormalisés pour rester économes.
- iPhone : notifications push uniquement si la PWA est ajoutée à l'écran d'accueil (iOS ≥ 16.4).
