// Catalogue public : produits actifs, catégories et marques (monté sur /api).
const express = require('express');
const { pool } = require('../db/connexion');
const { a, ErreurMetier, entier } = require('../lib/outils');

const router = express.Router();

const SELECT_PRODUIT = `
  SELECT p.id, p.nom, p.description, p.prix, p.image,
         p.categorie_id, c.nom AS categorie, p.marque_id, m.nom AS marque,
         (p.quantite_stock - p.quantite_reservee) AS quantite_disponible
    FROM produits p
    JOIN categories_produit c ON c.id = p.categorie_id
    LEFT JOIN marques m ON m.id = p.marque_id`;

const formater = (p) => ({
  id: p.id, nom: p.nom, description: p.description, prix: Number(p.prix), image: p.image,
  categorie_id: p.categorie_id, categorie: p.categorie, marque_id: p.marque_id, marque: p.marque,
  quantite_disponible: Math.max(0, Number(p.quantite_disponible))
});

/**
 * @swagger
 * /produits:
 *   get:
 *     tags: [Catalogue]
 *     summary: Rechercher dans le catalogue
 *     description: Liste les produits actifs, avec recherche par nom et filtres par catégorie, marque ou prix.
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string, maxLength: 100 }
 *         description: Texte recherché dans le nom du produit
 *       - in: query
 *         name: categorie
 *         schema: { type: integer }
 *         description: Identifiant de catégorie
 *       - in: query
 *         name: marque
 *         schema: { type: integer }
 *         description: Identifiant de marque
 *       - in: query
 *         name: prix_min
 *         schema: { type: number }
 *       - in: query
 *         name: prix_max
 *         schema: { type: number }
 *     responses:
 *       200:
 *         description: Liste des produits
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 produits:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Produit' }
 */
// Recherche par nom et filtres par catégorie, marque ou prix. Seuls les produits actifs sont affichés.
router.get('/produits', a(async (req, res) => {
  const where = ['p.actif = 1'];
  const params = [];
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  if (q) { where.push('p.nom LIKE ?'); params.push('%' + q.replace(/[\\%_]/g, '\\$&') + '%'); }
  const cat = entier(req.query.categorie);
  if (cat) { where.push('p.categorie_id = ?'); params.push(cat); }
  const marque = entier(req.query.marque);
  if (marque) { where.push('p.marque_id = ?'); params.push(marque); }
  const min = req.query.prix_min !== undefined && req.query.prix_min !== '' ? Number(req.query.prix_min) : null;
  const max = req.query.prix_max !== undefined && req.query.prix_max !== '' ? Number(req.query.prix_max) : null;
  if (min !== null && Number.isFinite(min)) { where.push('p.prix >= ?'); params.push(min); }
  if (max !== null && Number.isFinite(max)) { where.push('p.prix <= ?'); params.push(max); }
  const [lignes] = await pool.query(`${SELECT_PRODUIT} WHERE ${where.join(' AND ')} ORDER BY c.nom, p.nom`, params);
  res.json({ produits: lignes.map(formater) });
}));

/**
 * @swagger
 * /produits/{id}:
 *   get:
 *     tags: [Catalogue]
 *     summary: Détail d'un produit actif
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant du produit
 *     responses:
 *       200:
 *         description: Produit trouvé
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 produit: { $ref: '#/components/schemas/Produit' }
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 */
router.get('/produits/:id', a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Produit introuvable.', 404);
  const [[p]] = await pool.query(`${SELECT_PRODUIT} WHERE p.id = ? AND p.actif = 1`, [id]);
  if (!p) throw new ErreurMetier('Produit introuvable.', 404);
  res.json({ produit: formater(p) });
}));

/**
 * @swagger
 * /categories:
 *   get:
 *     tags: [Catalogue]
 *     summary: Liste des catégories
 *     responses:
 *       200:
 *         description: Catégories triées par nom
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 categories:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/ElementNomme' }
 */
router.get('/categories', a(async (req, res) => {
  const [lignes] = await pool.query('SELECT id, nom FROM categories_produit ORDER BY nom');
  res.json({ categories: lignes });
}));

/**
 * @swagger
 * /marques:
 *   get:
 *     tags: [Catalogue]
 *     summary: Liste des marques
 *     responses:
 *       200:
 *         description: Marques triées par nom
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 marques:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/ElementNomme' }
 */
router.get('/marques', a(async (req, res) => {
  const [lignes] = await pool.query('SELECT id, nom FROM marques ORDER BY nom');
  res.json({ marques: lignes });
}));

module.exports = router;
