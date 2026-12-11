# Catalogue d'équipements et devis (avant Phase 13)

## Objectif
Permettre à Djince de bâtir une bibliothèque d'équipements (prises/interrupteurs Legrand, tableaux, câbles, pompe à chaleur, Thermor Nagano, split…), de la chiffrer et de produire un devis par projet, pièce par pièce, avec main d'œuvre, puis de l'envoyer au client.

## Fonctionnalités
- Onglet **Devis** (admin et super admin) avec deux sous-onglets : **Devis** et **Catalogue**.
- Catalogue : ajout, modification des prix, archivage, suppression, recherche, filtre par catégorie, « liste de départ » (≈225 équipements dans 8 catégories, sans doublon, toujours accessible, **prix à 0 à renseigner** : aucun prix inventé). Unités : pièce, mètre, lot, heure, m². Les câbles se distinguent par diamètre dans le nom (ex. « Câble 2,5 mm² », unité mètre).
- Nouveau devis : on choisit un projet → une section par pièce, infos client copiées (e-mail modifiable). Lien « Faire un devis pour ce projet » dans la fiche projet.
- Par pièce : équipements du catalogue (quantité décimale, prix modifiable pour ce devis), lignes libres, main d'œuvre de la pièce (libellé + montant). Main d'œuvre générale en plus. Prix **TTC uniquement**.
- Numérotation DEV-AAAA-001. Statuts : Brouillon, Envoyé, Accepté, Refusé. Dupliquer, supprimer.
- **Envoyer le devis** : enregistre, génère le PDF dans le navigateur (sans serveur), puis : *Partager le PDF* (feuille de partage du téléphone, PDF joint) ou *1. Télécharger* + *2. Ouvrir l'e-mail* adressé au client (objet et texte pré-remplis ; le PDF se joint à la main). Après envoi, le statut passe de Brouillon à Envoyé.

## Limite à connaître
Le partage direct du PDF n'adresse pas automatiquement le destinataire (limite des navigateurs) ; la méthode en deux étapes pré-remplit l'adresse mais pas la pièce jointe.

## Architecture
- `src/lib/catalog.ts`, `catalogDb.ts` ; `quotes.ts` (calculs, numérotation, e-mail) ; `quotesDb.ts` ; `pdf.ts` (mini générateur PDF sans dépendance) ; `quotePdf.ts` (mise en page) ; `quoteShare.ts`.
- `src/components/quotes/*`, `src/app/(app)/quotes/page.tsx`.
- Firestore : `equipmentCatalog` et `quotes`, **lecture/écriture administrateur uniquement** (prix). Le devis embarque ses sections et copie le client : modifier le catalogue ou la fiche client ne change pas un devis existant. **Republier firestore.rules.**
- Barre mobile : colonnes = moitié du nombre d'onglets (2 lignes).

## Tests
Unitaires : catalog, quotes (calculs, arrondi, numérotation, validation, e-mail), pdf (structure, xref, pagination), quote-share. Intégration : page Devis/Catalogue. Règles : ajoutées, non exécutées (émulateur indisponible). Résultat : 34 fichiers, 326 tests OK, tsc propre, build OK.

## Recette
1. Republier les règles. 2. Devis → Catalogue → « liste de départ » → saisir les prix. 3. Devis → Nouveau devis → projet. 4. Ajouter équipements par pièce, main d'œuvre, vérifier le total. 5. Enregistrer, rouvrir. 6. Envoyer le devis sur téléphone : partage et mail. 7. Vérifier le PDF (client, pièces, total).

## Correctifs du 2026-12-10 (retour d'essai)
- Les boutons « Enregistrer » et « Envoyer le devis » sont aussi en haut du devis ; plus de contenu masqué par la barre d'onglets (marge basse augmentée).
- Pièces repliables : une seule ouverte à la fois (titre, nombre d'équipements, sous-total visibles repliées).
- Quantité : liste 1 à 10 (pièces, lots), « Autre… » ou saisie libre pour mètres, m², heures.
- Erreurs Firebase explicites : « permission-denied » = règles non publiées → Firestore → Règles → Publier. Un catalogue vide à cause d'un refus de lecture affiche maintenant ce message au lieu de rester silencieux.
- Rappel : `firestore.rules` doit être republié depuis la livraison du catalogue et des devis (collections `equipmentCatalog` et `quotes`). Le super admin a les mêmes droits que l'administrateur.

## Évolution du 2026-12-11 : sélecteur d'équipements
- Filtre par catégorie (puces « Toutes, Électricité, Câbles… » : seules les catégories présentes au catalogue), recherche conservée.
- Bouton **Terminé** fixé en haut de la fenêtre, avec le nombre d'ajouts ; chaque équipement ajouté devient vert avec une pastille « ✓ ×n » (quantité dans la pièce).
