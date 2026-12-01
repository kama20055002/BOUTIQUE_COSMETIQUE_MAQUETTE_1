// Panier du client authentifié (monté sur /api/panier).
const express = require('express');
const { pool } = require('../db/connexion');
const { a, ErreurMetier, entier, cents, dollars } = require('../lib/outils');
const { authentifier, exigerRole } = require('../middleware/auth');

const router = express.Router();
router.use(authentifier, exigerRole('client'));

const QUANTITE_MAX = 99;

async function panierId(utilisateurId) {
  await pool.query('INSERT IGNORE INTO paniers (utilisateur_id, date_creation) VALUES (?, ?)', [utilisateurId, new Date()]);
  const [[p]] = await pool.query('SELECT id FROM paniers WHERE utilisateur_id = ?', [utilisateurId]);
  return p.id;
}

async function contenu(utilisateurId) {
  const id = await panierId(utilisateurId);
  // Le prix affiché suit toujours le prix de vente actuel.
  await pool.query(
    'UPDATE details_panier dp JOIN produits p ON p.id = dp.produit_id SET dp.prix_unitaire = p.prix WHERE dp.panier_id = ?',
    [id]
  );
  const [lignes] = await pool.query(
    `SELECT dp.produit_id, p.nom, p.image, m.nom AS marque, dp.quantite, dp.prix_unitaire, p.actif,
            (p.quantite_stock - p.quantite_reservee) AS disponible
       FROM details_panier dp
       JOIN produits p ON p.id = dp.produit_id
       LEFT JOIN marques m ON m.id = p.marque_id
      WHERE dp.panier_id = ? ORDER BY dp.id`,
    [id]
  );
  let sousTotal = 0;
  let nombre = 0;
  const articles = lignes.map((l) => {
    const totalLigne = cents(l.prix_unitaire) * l.quantite;
    sousTotal += totalLigne;
    nombre += l.quantite;
    const disponible = Math.max(0, Number(l.disponible));
    return {
      produit_id: l.produit_id, nom: l.nom, image: l.image, marque: l.marque,
      quantite: l.quantite, prix_unitaire: Number(l.prix_unitaire), total_ligne: dollars(totalLigne),
      disponible, probleme: !l.actif || disponible < l.quantite
    };
  });
  return {
    articles,
    nombre_articles: nombre,
    sous_total: dollars(sousTotal),
    frais_livraison: Number(process.env.FRAIS_LIVRAISON || 0)
  };
}

/**
 * @swagger
 * /panier:
 *   get:
 *     tags: [Panier]
 *     summary: Consulter le panier
 *     description: Contenu du panier du client avec sous-total et frais de livraison. Les prix suivent toujours le prix de vente actuel.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Panier courant
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Panier' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
router.get('/', a(async (req, res) => {
  res.json(await contenu(req.utilisateur.id));
}));

/**
 * @swagger
 * /panier/articles:
 *   post:
 *     tags: [Panier]
 *     summary: Ajouter un produit au panier
 *     description: Ajoute le produit, ou cumule la quantité s'il est déjà présent. Refusé si la quantité dépasse le stock disponible.
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [produit_id]
 *             properties:
 *               produit_id: { type: integer }
 *               quantite: { type: integer, minimum: 1, maximum: 99, default: 1 }
 *     responses:
 *       201:
 *         description: Produit ajouté, panier mis à jour
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Panier' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
// Ajout d'un produit (ou de quantités supplémentaires si déjà présent)
router.post('/articles', a(async (req, res) => {
  const produitId = entier(req.body.produit_id);
  const quantite = req.body.quantite === undefined ? 1 : entier(req.body.quantite, 1, QUANTITE_MAX);
  if (!produitId || !quantite) throw new ErreurMetier('Produit ou quantité invalide.');

  const id = await panierId(req.utilisateur.id);
  const [[p]] = await pool.query(
    'SELECT nom, prix, actif, (quantite_stock - quantite_reservee) AS disponible FROM produits WHERE id = ?',
    [produitId]
  );
  if (!p || !p.actif) throw new ErreurMetier('Produit introuvable.', 404);
  const disponible = Number(p.disponible);
  if (disponible <= 0) throw new ErreurMetier(`« ${p.nom} » est en rupture de stock.`, 409);

  const [[existant]] = await pool.query('SELECT quantite FROM details_panier WHERE panier_id = ? AND produit_id = ?', [id, produitId]);
  const total = (existant ? existant.quantite : 0) + quantite;
  if (total > disponible) {
    throw new ErreurMetier(`Quantité demandée supérieure au stock disponible (${disponible}) pour « ${p.nom} ».`, 409);
  }
  await pool.query(
    `INSERT INTO details_panier (panier_id, produit_id, quantite, prix_unitaire) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantite = VALUES(quantite), prix_unitaire = VALUES(prix_unitaire)`,
    [id, produitId, total, p.prix]
  );
  res.status(201).json(await contenu(req.utilisateur.id));
}));

/**
 * @swagger
 * /panier/articles/{produitId}:
 *   patch:
 *     tags: [Panier]
 *     summary: Modifier la quantité d'un article
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: produitId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant du produit dans le panier
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantite]
 *             properties:
 *               quantite: { type: integer, minimum: 1, maximum: 99 }
 *     responses:
 *       200:
 *         description: Quantité modifiée, panier mis à jour
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Panier' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
// Modification de la quantité
router.patch('/articles/:produitId', a(async (req, res) => {
  const produitId = entier(req.params.produitId);
  const quantite = entier(req.body.quantite, 1, QUANTITE_MAX);
  if (!produitId || !quantite) throw new ErreurMetier('Quantité invalide.');
  const id = await panierId(req.utilisateur.id);
  const [[l]] = await pool.query(
    `SELECT p.nom, p.actif, (p.quantite_stock - p.quantite_reservee) AS disponible
       FROM details_panier dp JOIN produits p ON p.id = dp.produit_id
      WHERE dp.panier_id = ? AND dp.produit_id = ?`,
    [id, produitId]
  );
  if (!l) throw new ErreurMetier('Cet article n\'est pas dans le panier.', 404);
  if (!l.actif) throw new ErreurMetier(`« ${l.nom} » n'est plus disponible.`, 409);
  if (quantite > Number(l.disponible)) {
    throw new ErreurMetier(`Quantité demandée supérieure au stock disponible (${Math.max(0, Number(l.disponible))}) pour « ${l.nom} ».`, 409);
  }
  await pool.query('UPDATE details_panier SET quantite = ? WHERE panier_id = ? AND produit_id = ?', [quantite, id, produitId]);
  res.json(await contenu(req.utilisateur.id));
}));

/**
 * @swagger
 * /panier/articles/{produitId}:
 *   delete:
 *     tags: [Panier]
 *     summary: Retirer un produit du panier
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: produitId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant du produit à retirer
 *     responses:
 *       200:
 *         description: Produit retiré, panier mis à jour
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Panier' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
// Suppression d'un produit du panier
router.delete('/articles/:produitId', a(async (req, res) => {
  const produitId = entier(req.params.produitId);
  const id = await panierId(req.utilisateur.id);
  await pool.query('DELETE FROM details_panier WHERE panier_id = ? AND produit_id = ?', [id, produitId]);
  res.json(await contenu(req.utilisateur.id));
}));

module.exports = router;
module.exports.contenu = contenu;
