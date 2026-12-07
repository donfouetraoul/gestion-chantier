# Chantier Djince

Application web/PWA de gestion de chantier — projet **totalement indépendant** (dépôt, Firebase, hébergement dédiés), **100 % gratuit** (Firebase Spark, sans Cloud Functions ni Storage).

**Mise en ligne simple (GitHub Pages + connexion Google) : voir `docs/06-mise-en-ligne-github.md`.**

Documentation : `docs/01` analyse · `02` schéma Firestore · `03` rôles/sécurité · `04` plan projet · `05` Phase 1 (mise en route + recette).

```bash
npm install
cp .env.example .env.local   # config Firebase
npm run dev
npm test && npm run lint && npm run build
```
