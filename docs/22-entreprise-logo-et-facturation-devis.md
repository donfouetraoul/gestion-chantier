# Fiche entreprise, logo, et devis accepté → facturation du projet

## Fiche entreprise (Paramètres → Entreprise)
- Modifiable par l'administrateur (Djince) et le super administrateur. Valeurs de départ : **DJINCE ELEC**, SIRET **897 881 066 00020**. Téléphone, e-mail, adresse et conditions de paiement sont vides à renseigner.
- **Logo** : importer une image (JPG/PNG…, redimensionnée à 400 px max et convertie en JPEG léger, fond blanc) ou revenir au **logo proposé** (éclair orange devant une hélice de climatisation, fond bleu nuit), en attendant un logo définitif.
- Le logo et le nom s'affichent dans l'application (en-tête mobile, menu latéral sur ordinateur) pour tous les utilisateurs.
- Stockage : document Firestore `settings/company` (lecture : tout utilisateur actif ; écriture : administrateur et super admin).

## PDF du devis
En-tête : logo, raison sociale, SIRET, téléphone, e-mail, adresse ; à droite DEVIS, numéro, date, validité. Bloc « Conditions de paiement » avant la zone de signature. Pied de page : nom, SIRET, numéro du devis. Les informations sont celles en vigueur au moment de la génération du PDF.
Limite : l'icône d'installation sur l'écran d'accueil du téléphone reste l'icône actuelle (elle sera refaite avec le logo définitif).

## Devis accepté → montant facturé du projet
- Dans un devis au statut **Accepté**, bloc « Appliquer au projet » (« Réappliquer » si déjà fait, avec la date et le montant).
- Effet : **montant facturé du projet = total TTC du devis**. Case « matériel fourni » : si cochée, le total des équipements devient le montant « matériel » (exclu de la base des frais de maintenance) et le projet passe en « matériel inclus ».
- **Conservé** : acompte et échéances déjà saisis. **Inchangé** : statut du projet.
- Refusé avec explication : projet déjà « Facturé » (ses frais sont calculés), total à 0, acompte/échéances supérieurs au nouveau montant.
- Le devis est enregistré avant l'application, et l'opération (finance du projet, indicateur matériel, trace sur le devis) est faite en un seul lot.
- **Republier `firestore.rules`** (fiche entreprise).

## Tests
Entreprise (validation, SIRET), PDF (en-tête, image JPEG, xref exacte), écran Entreprise, facturation depuis un devis (cas nominal et refus), droits. 370 tests, tsc propre, build OK. Règles écrites, non exécutées.

## Recette
1. Paramètres → Entreprise : vérifier DJINCE ELEC / SIRET, ajouter téléphone et conditions de paiement, importer un logo, enregistrer.
2. Le logo apparaît en haut de l'application.
3. Générer un devis → PDF : en-tête complet, conditions de paiement.
4. Passer le devis à « Accepté » → Appliquer au projet → le montant facturé du projet (fiche projet → Finances) est celui du devis.
5. Refaire avec un projet « Facturé » : refus expliqué.
