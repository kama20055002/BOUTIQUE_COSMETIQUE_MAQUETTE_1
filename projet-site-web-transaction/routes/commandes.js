// Espace du gestionnaire du magasin (monté sur /api/gestion) :
// catalogue, prix, stocks, préparation et expédition des commandes payées.
const express = require('express');
const { pool, transaction } = require('../db/connexion');
const { a, ErreurMetier, entier, texte, STATUTS_COMMANDE } = require('../lib/outils');
const { authentifier, exigerRole } = require('../middleware/auth');
const { charger } = require('../lib/commandes');
const historique = require('../lib/historique');

const router = express.Router();
router.use(authentifier, exigerRole('gestionnaire'));

const SELECT_GESTION = `
  SELECT p.id, p.nom, p.description, p.prix, p.image, p.actif,
         p.quantite_stock, p.quantite_reservee, (p.quantite_stock - p.quantite_reservee) AS quantite_disponible,
         p.categorie_id, c.nom AS categorie, p.marque_id, m.nom AS marque
    FROM produits p
    JOIN categories_produit c ON c.id = p.categorie_id
    LEFT JOIN marques m ON m.id = p.marque_id`;

const formater = (p) => ({
  ...p, prix: Number(p.prix), actif: !!p.actif,
  quantite_disponible: Number(p.quantite_disponible)
});

// Valide les champs d'un produit (création ou modification).
async function lireProduit(b) {
  const nom = texte(b.nom, 1, 150);
  if (!nom) throw new ErreurMetier('Le nom du produit est obligatoire (150 caractères maximum).');
  const description = typeof b.description === 'string' && b.description.trim() ? texte(b.description, 1, 2000) : null;
  if (typeof b.description === 'string' && b.description.trim() && !description) throw new ErreurMetier('Description trop longue.');
  const prix = Number(b.prix);
  if (b.prix === '' || b.prix === null || !Number.isFinite(prix) || prix < 0 || prix > 100000 ||
      Math.abs(prix * 100 - Math.round(prix * 100)) > 1e-6) {
    throw new ErreurMetier('Le prix de vente doit être un montant positif avec au plus deux décimales.');
  }
  const image = typeof b.image === 'string' && b.image.trim() ? texte(b.image, 1, 255) : null;
  if (typeof b.image === 'string' && b.image.trim() && !image) throw new ErreurMetier('Chemin d\'image trop long.');
  const categorieId = entier(b.categorie_id);
  if (!categorieId) throw new ErreurMetier('Chaque produit doit appartenir à une catégorie.');
  const [[cat]] = await pool.query('SELECT id FROM categories_produit WHERE id = ?', [categorieId]);
  if (!cat) throw new ErreurMetier('Catégorie inexistante.');
  let marqueId = null;
  if (b.marque_id !== null && b.marque_id !== undefined && b.marque_id !== '') {
    marqueId = entier(b.marque_id);
    if (!marqueId) throw new ErreurMetier('Marque invalide.');
    const [[m]] = await pool.query('SELECT id FROM marques WHERE id = ?', [marqueId]);
    if (!m) throw new ErreurMetier('Marque inexistante.');
  }
  const stockQte = entier(b.quantite_stock, 0, 1000000);
  if (stockQte === null) throw new ErreurMetier('La quantité en stock doit être un entier positif ou nul.');
  return { nom, description, prix, image, categorieId, marqueId, stockQte, actif: b.actif === undefined ? 1 : (b.actif ? 1 : 0) };
}

// Tous les produits, actifs ou non
router.get('/produits', a(async (req, res) => {
  const [lignes] = await pool.query(`${SELECT_GESTION} ORDER BY p.actif DESC, c.nom, p.nom`);
  res.json({ produits: lignes.map(formater) });
}));

// Ajout d'un produit au catalogue
router.post('/produits', a(async (req, res) => {
  const p = await lireProduit(req.body);
  const [r] = await pool.query(
    `INSERT INTO produits (nom, description, prix, image, quantite_stock, quantite_reservee, actif, categorie_id, marque_id, date_creation)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    [p.nom, p.description, p.prix, p.image, p.stockQte, p.actif, p.categorieId, p.marqueId, new Date()]
  );
  const [[cree]] = await pool.query(`${SELECT_GESTION} WHERE p.id = ?`, [r.insertId]);
  res.status(201).json({ produit: formater(cree) });
}));

// Modification d'un produit (prix, description, image, catégorie, marque, stock)
router.put('/produits/:id', a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Produit introuvable.', 404);
  const p = await lireProduit(req.body);
  await transaction(async (conn) => {
    const [[ancien]] = await conn.query('SELECT quantite_reservee FROM produits WHERE id = ? FOR UPDATE', [id]);
    if (!ancien) throw new ErreurMetier('Produit introuvable.', 404);
    if (p.stockQte < ancien.quantite_reservee) {
      throw new ErreurMetier(`Le stock ne peut pas être inférieur aux quantités actuellement réservées (${ancien.quantite_reservee}).`, 409);
    }
    await conn.query(
      `UPDATE produits SET nom = ?, description = ?, prix = ?, image = ?, quantite_stock = ?, actif = ?,
              categorie_id = ?, marque_id = ? WHERE id = ?`,
      [p.nom, p.description, p.prix, p.image, p.stockQte, p.actif, p.categorieId, p.marqueId, id]
    );
  });
  const [[maj]] = await pool.query(`${SELECT_GESTION} WHERE p.id = ?`, [id]);
  res.json({ produit: formater(maj) });
}));

// Mise à jour rapide de la quantité en stock
router.patch('/produits/:id/stock', a(async (req, res) => {
  const id = entier(req.params.id);
  const qte = entier(req.body.quantite_stock, 0, 1000000);
  if (!id) throw new ErreurMetier('Produit introuvable.', 404);
  if (qte === null) throw new ErreurMetier('La quantité en stock doit être un entier positif ou nul.');
  await transaction(async (conn) => {
    const [[p]] = await conn.query('SELECT quantite_reservee FROM produits WHERE id = ? FOR UPDATE', [id]);
    if (!p) throw new ErreurMetier('Produit introuvable.', 404);
    if (qte < p.quantite_reservee) {
      throw new ErreurMetier(`Le stock ne peut pas être inférieur aux quantités actuellement réservées (${p.quantite_reservee}).`, 409);
    }
    await conn.query('UPDATE produits SET quantite_stock = ? WHERE id = ?', [qte, id]);
  });
  const [[maj]] = await pool.query(`${SELECT_GESTION} WHERE p.id = ?`, [id]);
  res.json({ produit: formater(maj) });
}));

// Retrait du catalogue : le produit n'est plus affiché, mais l'historique des commandes reste intact.
router.delete('/produits/:id', a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Produit introuvable.', 404);
  const [r] = await pool.query('UPDATE produits SET actif = 0 WHERE id = ?', [id]);
  if (!r.affectedRows) throw new ErreurMetier('Produit introuvable.', 404);
  res.json({ ok: true });
}));

// Produits en rupture de stock
router.get('/ruptures', a(async (req, res) => {
  const [lignes] = await pool.query(`${SELECT_GESTION} WHERE p.actif = 1 AND p.quantite_stock = 0 ORDER BY c.nom, p.nom`);
  res.json({ produits: lignes.map(formater) });
}));

// Commandes reçues (avec le statut de leur paiement)
router.get('/commandes', a(async (req, res) => {
  const statut = req.query.statut;
  if (statut && !STATUTS_COMMANDE.includes(statut)) throw new ErreurMetier('Statut invalide.');
  res.json({ commandes: statut ? await charger('c.statut = ?', [statut]) : await charger() });
}));

// Préparation puis expédition puis livraison : uniquement pour les commandes payées.
const SUIVANT = { 'Confirmée': 'En préparation', 'En préparation': 'Expédiée', 'Expédiée': 'Livrée' };

router.patch('/commandes/:id/statut', a(async (req, res) => {
  const id = entier(req.params.id);
  const nouveau = req.body.statut;
  if (!id) throw new ErreurMetier('Commande introuvable.', 404);

  await transaction(async (conn) => {
    const [[c]] = await conn.query('SELECT id, statut FROM commandes WHERE id = ? FOR UPDATE', [id]);
    if (!c) throw new ErreurMetier('Commande introuvable.', 404);
    const [[paye]] = await conn.query("SELECT id FROM paiements WHERE commande_id = ? AND statut = 'Accepté' LIMIT 1", [id]);
    if (!paye) throw new ErreurMetier('Une commande doit être payée avant d\'être préparée et expédiée.', 409);
    if (c.statut === 'Annulée') throw new ErreurMetier('Cette commande est annulée.', 409);
    if (SUIVANT[c.statut] !== nouveau) {
      throw new ErreurMetier(
        SUIVANT[c.statut]
          ? `Statut suivant attendu : « ${SUIVANT[c.statut]} ».`
          : 'Cette commande est déjà livrée.', 409
      );
    }
    await conn.query('UPDATE commandes SET statut = ? WHERE id = ?', [nouveau, id]);
    if (nouveau === 'Expédiée') {
      await conn.query('UPDATE livraisons SET statut = ?, date_expedition = ? WHERE commande_id = ?', [nouveau, new Date(), id]);
    } else {
      await conn.query('UPDATE livraisons SET statut = ? WHERE commande_id = ?', [nouveau, id]);
    }
    await historique.ajouter(conn, {
      commandeId: id, utilisateurId: req.utilisateur.id, evenement: 'Statut de commande',
      description: `Commande passée de « ${c.statut} » à « ${nouveau} ».`
    });
  });
  const [commande] = await charger('c.id = ?', [id]);
  res.json({ commande });
}));

module.exports = router;
