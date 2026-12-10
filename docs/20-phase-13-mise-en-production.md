# Phase 13 — MVP final et mise en production

## Objectifs
Revue de sécurité, sauvegarde des données, documentation d'exploitation, recette globale, remise à Djince.

## Ajouts de la phase
- **Sauvegarde manuelle gratuite** : bouton « Sauvegarder maintenant » (Mon profil pour l'administrateur, Paramètres pour le super admin). Télécharge `sauvegarde-chantier-AAAA-MM-JJ.json` (clients, projets, pièces, tâches, finances, transactions, contrats, interventions, frais, catalogue, devis, utilisateurs, réglages). Photos de tâches exclues. Une collection refusée n'empêche pas les autres (signalée dans le message).
- **Numéro de version** (1.0.0) affiché dans Mon profil et Paramètres.
- **Revue de sécurité automatisée** (`tests/rules-coverage.test.ts`) : toute collection utilisée par le code a une règle ; refus par défaut ; aucune règle `if true` ; aucune clé privée dans le code.
- Tous les onglets prévus sont actifs (`CURRENT_PHASE = 13`).

## Revue de sécurité (checklist)
| Point | État |
|---|---|
| Toute la sécurité est dans `firestore.rules` (pas de Cloud Functions) | OK |
| Finances, tarifs, devis, catalogue : administrateur / super admin seulement | OK |
| Chef de chantier : pas de montants ; intervenant : projets affectés seulement | OK |
| Collection inconnue : refusée | OK (testé) |
| Clé du compte de service Firebase : uniquement dans le secret GitHub `FIREBASE_SERVICE_ACCOUNT`, jamais dans le dépôt | À vérifier par vous (dépôt public) |
| Mot de passe d'application Gmail : uniquement dans le secret `SMTP_PASS` | À vérifier |
| Tests des règles (`tests/rules`) | **Écrits mais jamais exécutés** (émulateur indisponible dans mon environnement) |

## ⚠️ À faire AVANT de remettre l'application à Djince
1. **Changer l'expéditeur des e-mails de rappel** : dans GitHub → Settings → Secrets and variables → Actions, remplacer `SMTP_USER` par `makendyfrance@gmail.com` et `SMTP_PASS` par un mot de passe d'application créé **depuis le compte de Djince** (validation en 2 étapes activée, puis myaccount.google.com/apppasswords). Ne jamais envoyer ce mot de passe dans un message.
2. **Tester les e-mails** : GitHub → Actions → « Notifications » → Run workflow avec `dry_run` = oui (journal sans envoi), puis un vrai envoi.
3. **Republier `firestore.rules`** (Firestore → Règles → Publier).
4. Faire une **première sauvegarde** et la ranger hors du téléphone.
5. Vérifier que `donfouetplatini@gmail.com` (super admin) et `makendyfrance@gmail.com` (administrateur) ont bien leurs profils actifs (onglet Accès).

## Exploitation
- **Mise à jour** : envoyer les fichiers sur GitHub (mêmes chemins) + Commit ; le site se met à jour en 2–3 min. Les utilisateurs voient « Nouvelle version disponible — Actualiser ».
- **Règles** : à republier uniquement quand `firestore.rules` change.
- **Sauvegarde** : chaque semaine (bouton ci-dessus). Restauration : à demander au super admin (import à partir du JSON, hors périmètre de l'interface).
- **Quotas gratuits (plan Spark)** : surveiller Firestore → Utilisation (lectures 50 000/jour, écritures 20 000/jour). Le tableau de bord super admin affiche les volumes de données.
- **Coûts** : aucun service payant ; ne pas passer le projet au plan Blaze.
- **Accès** : ajouter/désactiver une personne depuis l'onglet Accès ; un compte désactivé perd tout accès immédiatement.

## Recette globale (parcours de bout en bout)
1. Connexion Google (admin) ; installation sur l'écran d'accueil.
2. Créer un client (avec e-mail) → un projet → 2 pièces → une tâche affectée.
3. Intervenant : voir seulement son projet, clôturer la tâche → avancement mis à jour.
4. Finances : montant facturé, acompte, échéances, encaissement ; frais de maintenance calculés.
5. Contrat d'entretien : intervention planifiée, clôture, échéance suivante, encaissement.
6. Cloche et tableau de bord : rappels J-7/J-1/J, graphiques.
7. Catalogue : liste de départ, saisie de prix → devis par pièce avec main d'œuvre → PDF → envoi.
8. Hors connexion : consulter, bandeau « hors ligne », reprise automatique.
9. Sauvegarde téléchargée et lisible.
10. Chef de chantier et intervenant : aucun onglet/montant financier visible.
