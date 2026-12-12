# 24 — Plans et documents du projet

## Fonctionnement
- Fiche projet → section repliable **Plans et documents** : « Ajouter un plan » (image/photo ou PDF), liste (nom, type, taille, date), consultation, suppression.
- Les photos/images sont compressées en JPEG (2 400 px max). Les **PDF sont limités à 3 Mo** (message clair sinon : compresser ou photographier le plan).
- Stockage dans Firestore (pas de Cloud Storage gratuit) : le fichier est découpé en morceaux (`projectFiles/{id}` + sous-collection `chunks`), écrit en un seul lot ; relu uniquement à l'ouverture.
- Consultation : image affichée dans l'application (+ « Ouvrir en grand »), PDF ouvert dans le lecteur du téléphone, bouton Télécharger. Une fois ouvert, un plan reste consultable hors ligne grâce au cache.
- Droits : ajout et suppression pour l'administrateur, le super administrateur et le chef de chantier ; consultation pour toute l'équipe affectée au projet.

## À faire / limites
- Règles Firestore modifiées : **à republier**. Tests de règles écrits mais jamais exécutés.
- Plans plus lourds que 3 Mo : à compresser avant envoi. Quota gratuit Firestore : 1 Go au total, à surveiller si beaucoup de plans.
- La suppression d'un projet ne supprime pas ses plans (ils restent en base, invisibles).
