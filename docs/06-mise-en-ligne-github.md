# 06 — Mise en ligne simple : GitHub + Google (100 % gratuit)

Principe : vous déposez les fichiers dans un dépôt GitHub, vous faites « Commit », GitHub construit et publie l'application tout seul (GitHub Pages).
Connexion avec Google ; vous autorisez ensuite chaque personne dans l'application.

**Même compte GitHub que votre premier projet : oui, aucun nouveau compte.** Il faut seulement un **nouveau dépôt**.
Le dépôt doit être **Public** (GitHub Pages gratuit l'exige). Ce n'est pas un risque : aucun mot de passe ni clé secrète n'est dans le code ; les données sont protégées par les règles Firestore et la connexion Google.

## Partie A — Firebase (5 min)
1. **Authentication → Méthode de connexion → Google → Activer.** Choisissez votre e-mail comme « e-mail d'assistance » → Enregistrer.
2. **Firestore Database → Règles** : ouvrez le fichier `firestore.rules` (Bloc-notes), cherchez `REMPLACER-PAR-VOTRE-EMAIL@gmail.com`, remplacez-le par **votre adresse Google, en minuscules**. Copiez TOUT le fichier, collez-le dans la console à la place de l'ancien contenu → **Publier**.
3. (Rien d'autre : plus besoin de créer l'administrateur à la main.)

## Partie B — GitHub (10 min)
1. https://github.com/new → *Repository name* : `gestion-chantier` · **Public** · cocher « Add a README file » est inutile · **Create repository**.
2. Sur votre ordinateur, **dézippez** `chantier-djince-phase1.zip`. Ouvrez le dossier obtenu.
3. Dans le dépôt : **Add file → Upload files**. Glissez **le contenu** du dossier (les dossiers `src`, `tests`, `docs`, `scripts`, `public` et les fichiers `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `firestore.rules`, etc.). Attendez la fin du chargement puis **Commit changes**.
   - Si GitHub affiche une limite de fichiers : déposez en 2 fois (d'abord `src`, puis le reste).
4. **Créer le fichier de mise en ligne** (les dossiers cachés sont souvent ignorés au glisser-déposer) :
   **Add file → Create new file** → dans le nom, tapez exactement `.github/workflows/deploy.yml` (les `/` créent les dossiers) → collez le contenu du fichier `deploy.yml` fourni (voir le message) → **Commit changes**.
5. **Settings → Pages → Build and deployment → Source : « GitHub Actions »**.
6. Onglet **Actions** : un travail « Mise en ligne (GitHub Pages) » démarre (2 à 4 min). Pastille verte = en ligne.
   Votre adresse : `https://VOTRE-PSEUDO.github.io/gestion-chantier/`

## Partie C — Autoriser le site dans Firebase (1 min)
**Authentication → Paramètres → Domaines autorisés → Ajouter un domaine** : `VOTRE-PSEUDO.github.io` (sans https ni chemin).

## Partie D — Premier accès
1. Ouvrez l'adresse, **Se connecter avec Google** avec l'adresse que vous avez mise dans les règles → vous devenez **Administrateur** automatiquement.
2. Pour chaque collaborateur : il ouvre l'adresse et se connecte avec son compte Google → « Demande d'accès envoyée ».
3. Vous, menu **Accès** → **Autoriser** en choisissant son rôle (Chef de chantier / Intervenant). Il rouvre l'application : c'est bon.
4. Retirer un accès : menu ⋮ de la personne → **Désactiver l'accès**.

## Mises à jour futures
Je vous donne de nouveaux fichiers ; vous les déposez dans le dépôt (Upload files, mêmes noms = remplacés) → Commit → mise en ligne automatique.

## Si ça ne marche pas
| Symptôme | Cause / solution |
|---|---|
| Pastille rouge dans Actions | Ouvrez-la, copiez-moi l'erreur |
| Page 404 | Settings → Pages : Source doit être « GitHub Actions » ; attendre la fin du travail vert |
| « Domaine non autorisé » à la connexion | Partie C |
| « Connexion Google non activée » | Partie A.1 |
| Après connexion : « Demande d'accès envoyée » alors que vous êtes le propriétaire | L'e-mail dans les règles diffère de votre compte Google (casse, faute) ou les règles ne sont pas publiées |
| Fenêtre Google bloquée | Autoriser les fenêtres surgissantes pour le site |
