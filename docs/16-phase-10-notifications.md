# 16 — Phase 10 : Notifications et rappels

## Objectifs
Ne plus rien oublier : rappels d'interventions d'entretien, d'échéances de contrats et d'échéances de projets, dans l'application (cloche) et par e-mail (J-7, J-1, jour J). 100 % gratuit.

## Écart assumé avec le schéma initial
Le schéma prévoyait une collection Firestore `notifications` écrite par un job. Pour fonctionner SANS configuration et sans doublons :
- **Cloche dans l'application** : rappels calculés en direct à partir des données que la personne a le droit de lire (aucune écriture, aucune règle nouvelle). « Lu » mémorisé sur l'appareil.
- **E-mails** : job quotidien GitHub Actions (Admin SDK) ; chaque envoi est consigné dans `notificationLog` (inaccessible depuis l'application, règle par défaut = refus) pour ne jamais envoyer deux fois.

## Fonctionnalités
- Cloche (en-tête) : pastille de non lus, liste (En retard / Aujourd'hui / Demain / Cette semaine), Ouvrir, Marquer comme lu, Tout marquer comme lu.
- Qui voit quoi : technicien = ses interventions ; chef de chantier = toutes les interventions ; administrateur et super administrateur = tout, y compris échéances de contrats et de projets (montants).
- E-mails : uniquement à 7 jours, 1 jour et jour J (pas en retard). Destinataires : technicien concerné et administrateurs actifs (ni le super administrateur, ni le chef de chantier). Échéances : administrateurs seulement.
- Intervention réalisée/annulée, contrat terminé/archivé, échéance payée : plus de rappel.

## Architecture
- `src/lib/notifications.ts` : logique pure partagée (paliers, rappels, destinataires, plan d'e-mails, « lu »).
- `src/lib/useReminders.ts`, `src/components/NotificationBell.tsx`.
- `scripts/notifier/` : job séparé (propre `package.json`, firebase-admin + nodemailer), n'affecte pas l'application.
- `.github/workflows/notifications.yml` : cron quotidien 06:00 UTC + lancement manuel (simulation par défaut).
- Aucune modification de `firestore.rules`.

## Mise en route des e-mails (optionnelle ; la cloche marche sans)
1. Firebase → ⚙ Paramètres du projet → Comptes de service → Générer une nouvelle clé privée → un fichier .json est téléchargé (NE PAS le mettre dans le dépôt).
2. GitHub → dépôt → Settings → Secrets and variables → Actions → New repository secret : `FIREBASE_SERVICE_ACCOUNT` = tout le contenu du .json.
3. Compte Gmail expéditeur : activer la validation en 2 étapes, puis créer un « mot de passe d'application » (myaccount.google.com/apppasswords). Secrets : `SMTP_USER` = adresse Gmail, `SMTP_PASS` = ce mot de passe de 16 caractères.
4. Créer le fichier `.github/workflows/notifications.yml` (Add file → Create new file, taper ce chemin) avec le contenu de `workflow-a-copier/notifications.yml`.
5. Onglet Actions → « Rappels par e-mail (quotidien) » → Run workflow, dry_run = 1 : lire le journal (nombre de rappels et e-mails prévus). Puis dry_run = 0 pour un envoi réel.
Note GitHub : sans activité dans le dépôt pendant 60 jours, GitHub suspend les tâches planifiées (un simple commit les réactive).

## Tests
`tests/notifications.test.ts` (dates, paliers, Paris, filtres, destinataires, idempotence, « lu »), `tests/notification-bell.test.tsx`. Total : 261 tests passent. Le job (`run.ts`) n'a pas pu être exécuté ici (pas d'accès à Firebase) : sa logique est testée via la bibliothèque, mais le branchement Firestore/SMTP reste à valider avec la simulation (étape 5).

## Recette
1. Créer une intervention pour demain : la cloche affiche « Demain » (administrateur et technicien affecté).
2. Chef de chantier : voit l'intervention, aucune échéance. Technicien : seulement les siennes.
3. « Tout marquer comme lu » : pastille disparue, toujours vide après rechargement.
4. Simulation du job : « 1 rappel(s), N e-mail(s) » ; envoi réel : e-mail reçu ; relancer : 0 e-mail (pas de doublon).
