// Configuration de la documentation Swagger / OpenAPI (accessible sur /api-docs).
// Les descriptions des routes sont écrites en commentaires @swagger dans le dossier routes/.
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'API — Boutique de cosmétiques ÉCLAT',
      version: '1.0.0',
      description:
        "API REST du site transactionnel (Node.js / Express / MySQL). Le paiement est **simulé**. " +
        "L'authentification repose sur un cookie HTTP-only `token` (JWT) posé par `/api/auth/connexion`."
    },
    servers: [{ url: '/api', description: 'Serveur courant (préfixe /api)' }],
    tags: [
      { name: 'Authentification', description: 'Inscription, connexion et session' },
      { name: 'Catalogue', description: 'Produits, catégories et marques (public)' },
      { name: 'Panier', description: 'Panier du client' },
      { name: 'Commandes', description: 'Commandes du client' },
      { name: 'Paiements', description: 'Paiement simulé et historique' },
      { name: 'Gestion', description: 'Espace du gestionnaire (rôle gestionnaire)' },
      { name: 'Administration', description: "Espace de l'administrateur (rôle administrateur)" }
    ],
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'token', description: 'JWT posé à la connexion (valide 8 h).' }
      },
      schemas: {
        Erreur: {
          type: 'object',
          properties: { erreur: { type: 'string', example: 'Commande introuvable.' } }
        },
        Ok: { type: 'object', properties: { ok: { type: 'boolean', example: true } } },
        Utilisateur: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            nom: { type: 'string', example: 'Tremblay' },
            prenom: { type: 'string', example: 'Marie' },
            courriel: { type: 'string', format: 'email', example: 'client@boutique.test' },
            role: { type: 'string', enum: ['client', 'gestionnaire', 'administrateur'] }
          }
        },
        Produit: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nom: { type: 'string' },
            description: { type: 'string', nullable: true },
            prix: { type: 'number', format: 'float', example: 24.99 },
            image: { type: 'string', nullable: true },
            categorie_id: { type: 'integer' },
            categorie: { type: 'string' },
            marque_id: { type: 'integer', nullable: true },
            marque: { type: 'string', nullable: true },
            quantite_disponible: { type: 'integer', description: 'Stock moins quantités réservées' }
          }
        },
        ProduitGestion: {
          allOf: [
            { $ref: '#/components/schemas/Produit' },
            {
              type: 'object',
              properties: {
                actif: { type: 'boolean' },
                quantite_stock: { type: 'integer' },
                quantite_reservee: { type: 'integer' }
              }
            }
          ]
        },
        ProduitEntree: {
          type: 'object',
          required: ['nom', 'prix', 'categorie_id', 'quantite_stock'],
          properties: {
            nom: { type: 'string', maxLength: 150 },
            description: { type: 'string', maxLength: 2000, nullable: true },
            prix: { type: 'number', description: 'Montant positif, 2 décimales maximum', example: 19.99 },
            image: { type: 'string', maxLength: 255, nullable: true },
            categorie_id: { type: 'integer' },
            marque_id: { type: 'integer', nullable: true },
            quantite_stock: { type: 'integer', minimum: 0 },
            actif: { type: 'boolean', default: true }
          }
        },
        ElementNomme: {
          type: 'object',
          properties: { id: { type: 'integer' }, nom: { type: 'string' } }
        },
        ArticlePanier: {
          type: 'object',
          properties: {
            produit_id: { type: 'integer' },
            nom: { type: 'string' },
            image: { type: 'string', nullable: true },
            marque: { type: 'string', nullable: true },
            quantite: { type: 'integer' },
            prix_unitaire: { type: 'number' },
            total_ligne: { type: 'number' },
            disponible: { type: 'integer' },
            probleme: { type: 'boolean', description: 'Produit inactif ou stock insuffisant' }
          }
        },
        Panier: {
          type: 'object',
          properties: {
            articles: { type: 'array', items: { $ref: '#/components/schemas/ArticlePanier' } },
            nombre_articles: { type: 'integer' },
            sous_total: { type: 'number' },
            frais_livraison: { type: 'number' }
          }
        },
        Paiement: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            commande_id: { type: 'integer' },
            montant: { type: 'number' },
            mode: { type: 'string', example: 'Carte (simulé)' },
            statut: { type: 'string', enum: ['En attente', 'Accepté', 'Refusé'] },
            date_paiement: { type: 'string', format: 'date-time' },
            expire_le: { type: 'string', format: 'date-time', nullable: true },
            motif: { type: 'string', nullable: true }
          }
        },
        Remboursement: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            commande_id: { type: 'integer' },
            montant: { type: 'number' },
            date_remboursement: { type: 'string', format: 'date-time' }
          }
        },
        Commande: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            date_commande: { type: 'string', format: 'date-time' },
            statut: { $ref: '#/components/schemas/StatutCommande' },
            sous_total: { type: 'number' },
            frais_livraison: { type: 'number' },
            montant_total: { type: 'number' },
            client: {
              type: 'object',
              properties: {
                id: { type: 'integer' }, nom: { type: 'string' },
                prenom: { type: 'string' }, courriel: { type: 'string' }
              }
            },
            livraison: {
              type: 'object',
              properties: {
                adresse: { type: 'string' }, ville: { type: 'string' }, province: { type: 'string' },
                code_postal: { type: 'string' },
                date_expedition: { type: 'string', format: 'date-time', nullable: true },
                statut: { type: 'string' }
              }
            },
            articles: { type: 'array', items: { type: 'object' } },
            paiements: { type: 'array', items: { $ref: '#/components/schemas/Paiement' } },
            remboursement: { allOf: [{ $ref: '#/components/schemas/Remboursement' }], nullable: true }
          }
        },
        StatutCommande: {
          type: 'string',
          enum: ['En attente de paiement', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée']
        }
      },
      responses: {
        NonAuthentifie: {
          description: 'Authentification requise ou session expirée',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Erreur' } } }
        },
        Interdit: {
          description: 'Droits insuffisants pour ce rôle',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Erreur' } } }
        },
        Introuvable: {
          description: 'Ressource introuvable',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Erreur' } } }
        },
        Invalide: {
          description: 'Données invalides',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Erreur' } } }
        },
        Conflit: {
          description: "Conflit avec l'état actuel (stock, statut, doublon…)",
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Erreur' } } }
        }
      }
    }
  },
  apis: ['./routes/*.js']
};

module.exports = swaggerJsdoc(options);