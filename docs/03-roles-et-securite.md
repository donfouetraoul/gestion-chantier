# 03 — Rôles, permissions et sécurité

## Matrice des droits

| Capacité | Administrateur | Chef de chantier | Intervenant |
|---|:-:|:-:|:-:|
| Gérer les utilisateurs (créer, rôle, désactiver) | ✅ | ❌ | ❌ |
| Finances, taux horaires, paramètres, compte Maintenance, statistiques financières | ✅ | ❌ | ❌ |
| Clients | ✅ | ✅ (pas de suppression) | ❌ |
| Projets (créer, modifier, affecter, archiver) | ✅ | ✅ | ❌ (lecture de ses projets) |
| Pièces / tâches (créer, modifier, affecter) | ✅ | ✅ | ❌ |
| Suivi d'avancement | ✅ | ✅ | ses projets |
| Mettre à jour statut / temps de **ses** tâches | ✅ | ✅ | ✅ |
| Photos et commentaires | ✅ | ✅ | ✅ (projets affectés) |
| Contrats d'entretien | ✅ | ✅ | ses interventions (sans prix) |
| Supprimer définitivement | ✅ | ❌ (archive) | ❌ |

## Défense en profondeur

1. **Règles Firestore** (`firestore.rules`) : source de vérité de la sécurité. Refus par défaut, rôle lu dans `users/{uid}`, compte `active` obligatoire, champs modifiables listés explicitement (`affectedKeys().hasOnly`), valeurs d'enum validées.
2. **Isolation par collection** pour tout ce qui est financier (impossible de « cacher un champ »).
3. **Interface** (`src/lib/auth/rbac.ts`) : masque menus et routes ; purement ergonomique.
4. **Provisionnement** : un compte Firebase Auth sans document `users/{uid}` n'a **aucun** droit. L'auto-inscription ne donne donc rien. Le premier admin est créé hors-ligne par `scripts/bootstrap-admin.mjs` (Admin SDK) : aucune règle n'autorise un client à s'attribuer un rôle.
5. **Anti-verrouillage / anti-escalade** : l'admin ne peut ni se rétrograder ni se désactiver ; nul ne modifie son propre rôle.
6. Pas de clé secrète dans le front : la config web Firebase est publique par conception ; la clé de service (scripts, GitHub Actions) est conservée hors dépôt (`.gitignore`, secrets GitHub).
7. Activer plus tard **Firebase App Check** (gratuit) pour limiter l'usage de l'API aux seules instances de l'application.

## Création d'utilisateurs sans Cloud Functions (Phase 2)

L'admin crée un compte via une **seconde instance Firebase côté client** (technique standard : l'admin reste connecté sur l'instance principale), puis écrit `users/{uid}` ;
l'utilisateur reçoit un e-mail de définition de mot de passe (Firebase Auth, gratuit). La désactivation passe par `active=false` (effet immédiat sur les règles).

## Fichier de règles

Voir `firestore.rules` à la racine : couvre **toutes** les collections du schéma (finalisé dès la Phase 1 pour que la sécurité ne soit pas ajoutée après coup).
Les tests `tests/rules/firestore.rules.test.ts` (≈ 30 scénarios) s'exécutent avec l'émulateur Firestore : `npm run test:rules`.
