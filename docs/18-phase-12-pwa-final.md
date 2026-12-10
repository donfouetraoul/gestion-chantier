# 18 — Phase 12 : PWA finale (Android et iPhone)

## Objectifs
Une application qui s'installe comme une vraie application, s'ouvre sans réseau, se met à jour proprement et le dit clairement à l'utilisateur. 100 % gratuit.

## Ce qui existait (phases 6b et suivantes)
Manifeste, icônes 192/512/Apple, bouton « Installer l'application » (Android) et mode d'emploi Safari (iPhone), service worker minimal, données Firestore avec cache hors ligne.

## Nouveautés
- **Service worker v2** : pages en « réseau d'abord » ; hors ligne : la page déjà vue, sinon le tableau de bord en cache, sinon une page « Vous êtes hors ligne » (avec Réessayer). Fichiers de l'application en cache (rapide, fonctionne sans réseau). Icônes et manifeste rafraîchis en arrière-plan. Aucun appel Firestore ou Google intercepté.
- **Mise à jour maîtrisée** : la nouvelle version est préparée en arrière-plan ; un bandeau « Une nouvelle version est disponible — Actualiser » apparaît (l'application ne change plus brusquement). La recherche de mise à jour se fait à chaque retour de l'application au premier plan.
- **Bandeau réseau** : « Hors ligne : vos modifications restent sur l'appareil et partiront au retour du réseau » puis « Connexion rétablie » (3 secondes). Les écritures hors ligne sont conservées par le cache Firestore et envoyées automatiquement.
- **Raccourcis** (appui long sur l'icône, Android) : Tableau de bord, Mes tâches, Entretien. Identifiant d'application et catégories dans le manifeste.
- Icône « maskable » : le casque tient dans la zone de sécurité (vérifié visuellement), donc pas de rognage sur les icônes rondes d'Android.

## Volontairement non réalisé
- **Notifications push** (téléphone verrouillé) : demanderait un serveur d'envoi, des clés VAPID, et sur iPhone une application déjà installée sur l'écran d'accueil (iOS 16.4+). Les rappels restent : cloche dans l'application et e-mails (Phase 10). À étudier plus tard si besoin.

## Architecture
`src/lib/serviceWorker.ts` (code du worker), `src/app/sw.js/route.ts`, `src/app/offline/page.tsx`, `src/components/NetworkStatus.tsx`, `src/components/PwaRegister.tsx`, `src/app/manifest.ts`. Aucune règle Firestore modifiée.

## Tests
`tests/pwa.test.tsx` : le worker est exécuté dans un faux environnement (préchargement, pas d'activation automatique, nettoyage des anciens caches, secours hors ligne en 3 niveaux, requêtes externes ignorées), manifeste, bandeau réseau, page hors ligne, bandeau de mise à jour. Total : 288 tests. Non testé sur de vrais téléphones (voir recette).

## Recette sur téléphone
1. Android (Chrome) : ouvrir le site → « Installer l'application » → l'icône apparaît ; appui long : raccourcis.
2. iPhone (Safari) : Partager → « Sur l'écran d'accueil ».
3. Ouvrir l'application installée, naviguer (Tableau de bord, Tâches), puis passer en mode avion : l'application reste ouverte, bandeau « Hors ligne » ; les pages déjà visitées s'ouvrent ; une page jamais visitée affiche le tableau de bord ou la page hors ligne.
4. Hors ligne, modifier une tâche, puis couper le mode avion : bandeau « Connexion rétablie » et la modification arrive (vérifier sur un autre appareil).
5. Après une mise à jour du site : rouvrir l'application → bandeau « Nouvelle version » → Actualiser.
