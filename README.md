# Okours academy

Plateforme tout-en-un : cours en ligne, boutique (produits numériques et services), réseau et communautés.
Next.js 15 + React 19 + TypeScript.

## Lancer en local
```bash
npm install
cp .env.example .env.local   # renseigner CHARIOW_API_KEY et CHARIOW_API_BASE_URL
npm run dev
```

## État actuel
- Pages : accueil, cours, boutique, réseau, communautés (données d'exemple dans `lib/data.ts`).
- Boutique : `lib/chariow.ts` renvoie les données d'exemple tant que la clé et l'URL Chariow ne sont pas définies. L'endpoint et le format de réponse restent à confirmer.
- Interactions (inscription, panier, connexion) : état local seulement, pas encore persisté.

## À faire
- Confirmer l'endpoint produits Chariow et mapper la réponse vers `Product`.
- Paiement : créer la commande via Chariow et traiter le webhook de confirmation.
- Base de données pour utilisateurs, cours, inscriptions, messages et connexions.
- Authentification.
