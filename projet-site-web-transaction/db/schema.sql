-- Boutique de cosmétiques en ligne : schéma MySQL (8.x)
-- Toutes les dates sont stockées en UTC.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS historique;
DROP TABLE IF EXISTS remboursements;
DROP TABLE IF EXISTS paiements;
DROP TABLE IF EXISTS livraisons;
DROP TABLE IF EXISTS details_commande;
DROP TABLE IF EXISTS commandes;
DROP TABLE IF EXISTS details_panier;
DROP TABLE IF EXISTS paniers;
DROP TABLE IF EXISTS produits;
DROP TABLE IF EXISTS marques;
DROP TABLE IF EXISTS categories_produit;
DROP TABLE IF EXISTS utilisateurs;
DROP TABLE IF EXISTS roles;
SET FOREIGN_KEY_CHECKS = 1;

-- Rôle : client, gestionnaire ou administrateur
CREATE TABLE roles (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  nom VARCHAR(20) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Utilisateur : client ou personnel
CREATE TABLE utilisateurs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(80) NOT NULL,
  prenom VARCHAR(80) NOT NULL,
  courriel VARCHAR(150) NOT NULL UNIQUE,
  mot_de_passe VARCHAR(100) NOT NULL,
  role_id TINYINT UNSIGNED NOT NULL,
  actif TINYINT(1) NOT NULL DEFAULT 1,
  date_creation DATETIME NOT NULL,
  CONSTRAINT fk_utilisateur_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CatégorieProduit
CREATE TABLE categories_produit (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Marque
CREATE TABLE marques (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Produit : toujours dans une catégorie, marque facultative.
-- quantite_reservee = quantités retenues temporairement pendant un paiement.
-- Quantité disponible à la vente = quantite_stock - quantite_reservee.
CREATE TABLE produits (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(150) NOT NULL,
  description TEXT,
  prix DECIMAL(10,2) NOT NULL,
  image VARCHAR(255),
  quantite_stock INT NOT NULL DEFAULT 0,
  quantite_reservee INT NOT NULL DEFAULT 0,
  actif TINYINT(1) NOT NULL DEFAULT 1,
  categorie_id INT UNSIGNED NOT NULL,
  marque_id INT UNSIGNED NULL,
  date_creation DATETIME NOT NULL,
  CONSTRAINT chk_produit_prix CHECK (prix >= 0),
  CONSTRAINT chk_produit_stock CHECK (quantite_stock >= 0),
  CONSTRAINT chk_produit_reserve CHECK (quantite_reservee >= 0),
  CONSTRAINT fk_produit_categorie FOREIGN KEY (categorie_id) REFERENCES categories_produit(id),
  CONSTRAINT fk_produit_marque FOREIGN KEY (marque_id) REFERENCES marques(id),
  INDEX idx_produit_categorie (categorie_id),
  INDEX idx_produit_marque (marque_id),
  INDEX idx_produit_nom (nom)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Panier : un panier par client
CREATE TABLE paniers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT UNSIGNED NOT NULL UNIQUE,
  date_creation DATETIME NOT NULL,
  CONSTRAINT fk_panier_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- DétailPanier : produit, quantité et prix affiché
CREATE TABLE details_panier (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  panier_id INT UNSIGNED NOT NULL,
  produit_id INT UNSIGNED NOT NULL,
  quantite INT NOT NULL,
  prix_unitaire DECIMAL(10,2) NOT NULL,
  CONSTRAINT chk_detail_panier_qte CHECK (quantite > 0),
  CONSTRAINT fk_detail_panier_panier FOREIGN KEY (panier_id) REFERENCES paniers(id) ON DELETE CASCADE,
  CONSTRAINT fk_detail_panier_produit FOREIGN KEY (produit_id) REFERENCES produits(id),
  UNIQUE KEY uq_panier_produit (panier_id, produit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Commande : date, montant total, statut, client associé.
-- Les prix incluent déjà les taxes : montant_total = sous_total + frais_livraison.
CREATE TABLE commandes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT UNSIGNED NOT NULL,
  date_commande DATETIME NOT NULL,
  sous_total DECIMAL(10,2) NOT NULL,
  frais_livraison DECIMAL(10,2) NOT NULL,
  montant_total DECIMAL(10,2) NOT NULL,
  statut ENUM('En attente de paiement','Confirmée','En préparation','Expédiée','Livrée','Annulée')
    NOT NULL DEFAULT 'En attente de paiement',
  CONSTRAINT fk_commande_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
  INDEX idx_commande_utilisateur (utilisateur_id),
  INDEX idx_commande_statut (statut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- DétailCommande : produits commandés, quantités et prix unitaires
CREATE TABLE details_commande (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  commande_id INT UNSIGNED NOT NULL,
  produit_id INT UNSIGNED NOT NULL,
  quantite INT NOT NULL,
  prix_unitaire DECIMAL(10,2) NOT NULL,
  CONSTRAINT chk_detail_commande_qte CHECK (quantite > 0),
  CONSTRAINT fk_detail_commande_commande FOREIGN KEY (commande_id) REFERENCES commandes(id),
  CONSTRAINT fk_detail_commande_produit FOREIGN KEY (produit_id) REFERENCES produits(id),
  INDEX idx_detail_commande_commande (commande_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Livraison : adresse, date d'expédition et statut (suit le statut de la commande)
CREATE TABLE livraisons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  commande_id INT UNSIGNED NOT NULL UNIQUE,
  adresse VARCHAR(200) NOT NULL,
  ville VARCHAR(100) NOT NULL,
  province VARCHAR(100) NOT NULL,
  code_postal VARCHAR(12) NOT NULL,
  date_expedition DATETIME NULL,
  statut ENUM('En attente de paiement','Confirmée','En préparation','Expédiée','Livrée','Annulée')
    NOT NULL DEFAULT 'En attente de paiement',
  CONSTRAINT fk_livraison_commande FOREIGN KEY (commande_id) REFERENCES commandes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Paiement : montant, date, mode et statut de la transaction (paiement simulé).
-- Aucune donnée bancaire n'est saisie ni conservée.
CREATE TABLE paiements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  commande_id INT UNSIGNED NOT NULL,
  montant DECIMAL(10,2) NOT NULL,
  mode VARCHAR(40) NOT NULL DEFAULT 'Carte (simulé)',
  statut ENUM('En attente','Accepté','Refusé') NOT NULL DEFAULT 'En attente',
  date_paiement DATETIME NOT NULL,
  expire_le DATETIME NULL,
  motif VARCHAR(120) NULL,
  CONSTRAINT fk_paiement_commande FOREIGN KEY (commande_id) REFERENCES commandes(id),
  INDEX idx_paiement_commande (commande_id),
  INDEX idx_paiement_statut (statut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Remboursement simulé : enregistré à l'annulation d'une commande confirmée, avant son expédition.
-- Il se rattache toujours à un paiement déjà accepté.
CREATE TABLE remboursements (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  paiement_id INT UNSIGNED NOT NULL UNIQUE,
  commande_id INT UNSIGNED NOT NULL,
  montant DECIMAL(10,2) NOT NULL,
  date_remboursement DATETIME NOT NULL,
  CONSTRAINT fk_remboursement_paiement FOREIGN KEY (paiement_id) REFERENCES paiements(id),
  CONSTRAINT fk_remboursement_commande FOREIGN KEY (commande_id) REFERENCES commandes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Historique : suivi des commandes et des transactions
CREATE TABLE historique (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  commande_id INT UNSIGNED NULL,
  utilisateur_id INT UNSIGNED NULL,
  evenement VARCHAR(60) NOT NULL,
  description VARCHAR(255) NOT NULL,
  date_evenement DATETIME NOT NULL,
  CONSTRAINT fk_historique_commande FOREIGN KEY (commande_id) REFERENCES commandes(id),
  CONSTRAINT fk_historique_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
  INDEX idx_historique_commande (commande_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
