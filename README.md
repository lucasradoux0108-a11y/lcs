# Shopify Replica

Plateforme e-commerce complète inspirée de Shopify : back-office d'administration, boutique en ligne, API et base SQLite — tout fonctionne hors ligne.

## Fonctionnalités

**Administration (`/admin`)**
- Dashboard : chiffre d'affaires, commandes, panier moyen, taux de conversion, entonnoir, graphique des ventes, commandes récentes, stock faible, activité.
- Produits : créer, modifier, archiver ; variantes, prix barrés, stock, SKU ; images uploadées ; collections, étiquettes, type, fournisseur ; recherche, filtres, actions groupées.
- Collections : regrouper des produits par thème.
- Commandes : liste filtrable, détail, expédier (avec suivi), marquer payée, remboursement (total/partiel, avec remise en stock), annuler, notes internes, création manuelle (facture).
- Clients : segments automatiques (nouveaux, VIP, fidèles, inactifs…), historique d'achat, édition, note.
- Codes promo : pourcentage / montant fixe / livraison offerte, minimum, limite d'usage, dates de validité.
- Statistiques : graphique quotidien, meilleures ventes, codes utilisés.
- Boutique en ligne : 4 modèles de thème, palette, typographie, bandeau d'annonce, section d'accueil, aperçu temps réel.
- Paramètres : nom, e-mail, frais de livraison, seuil de livraison offerte.
- Recherche globale multi-sections.

**Boutique**
- Accueil avec hero, collections, mise en avant.
- Catalogue avec filtres (catégorie, stock, tri) et recherche.
- Fiche produit : galerie, variantes, quantité, stock faible, produits similaires.
- Panier en tiroir avec codes promo.
- Checkout une page (carte simulée : 4242… OK, 4000…0002 refusée).
- Confirmation de commande.
- Compte client : inscription, connexion, historique, modification du profil.

**API**
- Express + SQLite (module `node:sqlite` intégré).
- Authentification admin et client par JWT signé HMAC, rate limit.
- Validation des entrées, erreurs par champ en français.
- Analytics (événements de session) et rapports agrégés.

## Démarrer

```bash
npm install
cd client && npx vite build && cd ..
npm run seed -w server          # charge 12 produits, 60 j d'historique, 3 codes promo
npm start                       # http://localhost:3000
```

Admin : `admin@example.com` / `admin123` (variables `ADMIN_EMAIL`, `ADMIN_PASSWORD`).

## Développement

```bash
npm run dev   # serveur + Vite avec hot-reload
```

## Tests

```bash
npm test
```

Couvre : auth, calcul des totaux, création/paiement/expédition/remboursement/annulation, stock, codes promo, comptes client, isolation brouillons, validation du thème.
