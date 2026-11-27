# ÉCLAT — Boutique de cosmétiques en ligne (Projet 6)

Site transactionnel : Node.js + Express, MySQL, front-end HTML / CSS / JavaScript.
Paiement **simulé** : aucune donnée bancaire n'est saisie, transmise ni conservée.

## Démarrage local

1. Installer les dépendances : `npm install`
2. Copier `.env.example` en `.env`, puis renseigner l'accès MySQL (`DB_USER`, `DB_PASSWORD`…) et un `JWT_SECRET` long et aléatoire.
3. Créer les tables et les données de démonstration : `npm run db:init`
   (efface et recrée toutes les tables ; crée la base si l'utilisateur MySQL en a le droit)
4. Démarrer : `npm start` puis ouvrir http://localhost:3000
5. Tester les règles de gestion (serveur démarré) : `npm test`

## Comptes de démonstration

| Rôle | Courriel | Mot de passe |
|---|---|---|
| Client | client@boutique.test | Client123! |
| Gestionnaire | gestionnaire@boutique.test | Gestion123! |
| Administrateur | admin@boutique.test | Admin123! |

## Organisation

```
server.js          point d'entrée
.env               configuration et secrets (jamais publié)
public/pages/      pages HTML        public/css, public/js, public/images
routes/            API (auth, produits, panier, commandes, paiements, gestion, admin)
middleware/        authentification et contrôle des rôles
lib/               règles communes (stock, commandes, historique)
db/                schema.sql, init.js (données de départ), connexion.js
tests/             tests des règles de gestion
```

## Règles de gestion appliquées

- Authentification obligatoire pour commander ; rôles client, gestionnaire, administrateur.
- Prix **taxes incluses** : total = sous-total + frais de livraison fixes (`FRAIS_LIVRAISON`). Le total est toujours recalculé côté serveur.
- Quantité commandée limitée au stock disponible ; produit en rupture non commandable.
- Paiement : les quantités sont **réservées** temporairement (`DUREE_RESERVATION_MIN`), le stock n'est **déduit définitivement** qu'à l'acceptation du paiement. Paiement refusé ou expiré : commande non confirmée, quantités libérées.
- Une commande doit être payée avant d'être préparée et expédiée.
- Annulation possible tant que la commande n'est pas expédiée : stock rétabli et remboursement simulé enregistré (si la commande était payée). Aucun retour après expédition.
- Chiffre d'affaires = paiements acceptés − remboursements.
- Historique conservé pour les commandes et les transactions.

## Images des produits

Les produits utilisent des rendus dessinés par `public/js/visuels.js`. Pour une vraie photo : placer le fichier dans `public/images/`, puis indiquer `/images/nom.jpg` dans le champ « Image » du produit (espace gestionnaire).

## Avant une mise en ligne réelle

Retirer le bloc « Comptes de démonstration » de `public/pages/connexion.html` et changer les mots de passe de départ.
