# 23 — Devis au format Djince + bibliothèque de prestations

## Ce qui a été fait
- **Logo d'origine** de DJINCE ELEC extrait de ses devis (ellipses bleue et rouge) : c'est maintenant le logo par défaut (bouton « Logo d'origine »). Il reste modifiable.
- **Prestations au catalogue** (2 nouvelles catégories : *Prestations électricité*, *Prestations climatisation et PAC*) : 31 prestations avec les prix réels de ses devis (tableau 1 800 €, spot 70 €, prise 80 €, VMC 1 100 €, climatisation 5 kW 2 650 €…). Chaque prestation a un **nom** (en gras sur le devis) et une **description** (texte qui suit). Ajout via Catalogue → « Ajouter la liste de départ » (sans doublon).
- **Devis identique aux siens** : en-tête (logo, adresse, SIREN), DEVIS n° / Rév. / date / valide jusqu'au / durée estimée, bloc CLIENT, introduction, tableau N° · Désignation · Qté · Unité · Prix U. HT · Total HT numéroté **zone (Rez de chaussée, Étage) → pièce → ligne** avec sous-totaux, ACOMPTE, MODES DE PAIEMENT (IBAN/BIC, chèque), Total HT / TVA 0 % / Total TTC / Net à payer, « Bon pour accord », NOTES (art. 293 B), pied de page légal (EI, adresse, SIREN, RCP et décennale) et pagination sur chaque page.
- **Numéro** au format D202600048 (modifiable, pour continuer sa numérotation actuelle).
- **Fiche entreprise** : nouveaux champs nom légal, assurance, IBAN, BIC, mention TVA, acompte par défaut, introduction par défaut.

## Limites
- Le **QR code** « retrouver votre devis en ligne » n'est pas reproduit (pas de devis en ligne).
- L'**IBAN n'est pas dans le code** (dépôt public) : Djince le saisit dans Paramètres → Entreprise.
- Descriptions de certaines lignes rédigées d'après le modèle de ses devis : à relire.
- Règles Firestore modifiées : **à republier**. Tests de règles toujours jamais exécutés.

## Ajout : prestations et équipements par pièce, dans le projet
- Dans la fiche d'un projet → Pièces → ouvrir une pièce : deux onglets **Tâches** (avec la bibliothèque de tâches) et **Prestations / devis** (administrateurs seulement : les prix restent invisibles des intervenants).
- L'onglet Prestations / devis donne accès au catalogue complet (filtre par catégorie, recherche, ×n, bouton Terminé), lignes libres, quantités, prix, descriptions, niveau (Rez de chaussée, Étage…) et main d'œuvre de la pièce. Bouton **Enregistrer** et total prévu toujours visibles ; le total de la pièce s'affiche aussi dans l'en-tête de la pièce.
- « Créer le devis du projet » reprend **tout** : pièces, niveaux, prestations, équipements, quantités, prix, main d'œuvre. Le devis reste modifiable ensuite.
- Stockage : collection admin `projectPlans/{projetId}` (règles Firestore à republier).
- Le même éditeur de pièce sert dans le projet et dans le devis : saisie unique.
