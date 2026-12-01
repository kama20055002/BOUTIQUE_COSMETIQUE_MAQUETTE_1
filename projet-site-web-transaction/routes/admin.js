// Espace de l'administrateur (monté sur /api/admin) :
// catégories, marques, utilisateurs et rôles, commandes, transactions, statistiques.
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db/connexion');
const { a, ErreurMetier, entier, texte, STATUTS_COMMANDE } = require('../lib/outils');
const { authentifier, exigerRole } = require('../middleware/auth');
const { charger } = require('../lib/commandes');

const router = express.Router();
router.use(authentifier, exigerRole('administrateur'));

async function enregistrer(fn) {
  try { return await fn(); } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ErreurMetier('Ce nom existe déjà.', 409);
    throw e;
  }
}

/**
 * @swagger
 * /admin/categories:
 *   get:
 *     tags: [Administration]
 *     summary: Lister une catégorie avec le nombre de produits associés
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Liste
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 categories:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       nom: { type: string }
 *                       nombre_produits: { type: integer }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *   post:
 *     tags: [Administration]
 *     summary: Créer une catégorie
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom]
 *             properties:
 *               nom: { type: string, maxLength: 80 }
 *     responses:
 *       201:
 *         description: Élément créé
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ElementNomme' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 * /admin/categories/{id}:
 *   put:
 *     tags: [Administration]
 *     summary: Renommer une catégorie
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom]
 *             properties:
 *               nom: { type: string, maxLength: 80 }
 *     responses:
 *       200:
 *         description: Élément modifié
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ElementNomme' }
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
 *   delete:
 *     tags: [Administration]
 *     summary: Supprimer une catégorie
 *     description: Refusé si des produits y sont encore associés.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant
 *     responses:
 *       200:
 *         description: Élément supprimé
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ok' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
/**
 * @swagger
 * /admin/marques:
 *   get:
 *     tags: [Administration]
 *     summary: Lister une marque avec le nombre de produits associés
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Liste
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 marques:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       nom: { type: string }
 *                       nombre_produits: { type: integer }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *   post:
 *     tags: [Administration]
 *     summary: Créer une marque
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom]
 *             properties:
 *               nom: { type: string, maxLength: 80 }
 *     responses:
 *       201:
 *         description: Élément créé
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ElementNomme' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 * /admin/marques/{id}:
 *   put:
 *     tags: [Administration]
 *     summary: Renommer une marque
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom]
 *             properties:
 *               nom: { type: string, maxLength: 80 }
 *     responses:
 *       200:
 *         description: Élément modifié
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ElementNomme' }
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
 *   delete:
 *     tags: [Administration]
 *     summary: Supprimer une marque
 *     description: Refusé si des produits y sont encore associés.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant
 *     responses:
 *       200:
 *         description: Élément supprimé
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ok' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
// Gestion des catégories et des marques (même logique)
function crud(chemin, table, colonneProduit, libelle) {
  router.get(`/${chemin}`, a(async (req, res) => {
    const [lignes] = await pool.query(
      `SELECT t.id, t.nom, COUNT(p.id) AS nombre_produits
         FROM ${table} t LEFT JOIN produits p ON p.${colonneProduit} = t.id
        GROUP BY t.id, t.nom ORDER BY t.nom`
    );
    res.json({ [chemin]: lignes.map((l) => ({ ...l, nombre_produits: Number(l.nombre_produits) })) });
  }));

  router.post(`/${chemin}`, a(async (req, res) => {
    const nom = texte(req.body.nom, 1, 80);
    if (!nom) throw new ErreurMetier(`Le nom ${libelle} est obligatoire (80 caractères maximum).`);
    const r = await enregistrer(() => pool.query(`INSERT INTO ${table} (nom) VALUES (?)`, [nom]));
    res.status(201).json({ id: r[0].insertId, nom });
  }));

  router.put(`/${chemin}/:id`, a(async (req, res) => {
    const id = entier(req.params.id);
    const nom = texte(req.body.nom, 1, 80);
    if (!id) throw new ErreurMetier('Élément introuvable.', 404);
    if (!nom) throw new ErreurMetier(`Le nom ${libelle} est obligatoire (80 caractères maximum).`);
    const r = await enregistrer(() => pool.query(`UPDATE ${table} SET nom = ? WHERE id = ?`, [nom, id]));
    if (!r[0].affectedRows) throw new ErreurMetier('Élément introuvable.', 404);
    res.json({ id, nom });
  }));

  router.delete(`/${chemin}/:id`, a(async (req, res) => {
    const id = entier(req.params.id);
    if (!id) throw new ErreurMetier('Élément introuvable.', 404);
    const [[n]] = await pool.query(`SELECT COUNT(*) AS n FROM produits WHERE ${colonneProduit} = ?`, [id]);
    if (n.n > 0) throw new ErreurMetier(`Suppression impossible : ${n.n} produit(s) y sont associés.`, 409);
    const [r] = await pool.query(`DELETE FROM ${table} WHERE id = ?`, [id]);
    if (!r.affectedRows) throw new ErreurMetier('Élément introuvable.', 404);
    res.json({ ok: true });
  }));
}
crud('categories', 'categories_produit', 'categorie_id', 'de la catégorie');
crud('marques', 'marques', 'marque_id', 'de la marque');

// Utilisateurs et rôles
const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @swagger
 * /admin/utilisateurs:
 *   get:
 *     tags: [Administration]
 *     summary: Lister les utilisateurs et leurs rôles
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Liste des utilisateurs
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 utilisateurs:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - $ref: '#/components/schemas/Utilisateur'
 *                       - type: object
 *                         properties:
 *                           actif: { type: boolean }
 *                           date_creation: { type: string, format: date-time }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
router.get('/utilisateurs', a(async (req, res) => {
  const [lignes] = await pool.query(
    `SELECT u.id, u.nom, u.prenom, u.courriel, u.actif, u.date_creation, r.nom AS role
       FROM utilisateurs u JOIN roles r ON r.id = u.role_id ORDER BY u.id`
  );
  res.json({ utilisateurs: lignes.map((u) => ({ ...u, actif: !!u.actif })) });
}));

/**
 * @swagger
 * /admin/utilisateurs:
 *   post:
 *     tags: [Administration]
 *     summary: Créer un utilisateur avec un rôle donné
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nom, prenom, courriel, mot_de_passe, role]
 *             properties:
 *               nom: { type: string, maxLength: 80 }
 *               prenom: { type: string, maxLength: 80 }
 *               courriel: { type: string, format: email }
 *               mot_de_passe: { type: string, format: password, minLength: 8 }
 *               role: { type: string, enum: [client, gestionnaire, administrateur] }
 *     responses:
 *       201:
 *         description: Utilisateur créé
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id: { type: integer }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
router.post('/utilisateurs', a(async (req, res) => {
  const nom = texte(req.body.nom, 1, 80);
  const prenom = texte(req.body.prenom, 1, 80);
  const courriel = texte(req.body.courriel, 3, 150);
  const mdp = req.body.mot_de_passe;
  if (!nom || !prenom) throw new ErreurMetier('Le nom et le prénom sont obligatoires.');
  if (!courriel || !COURRIEL.test(courriel)) throw new ErreurMetier('Adresse courriel invalide.');
  if (typeof mdp !== 'string' || mdp.length < 8 || mdp.length > 100 || !/[A-Za-z]/.test(mdp) || !/\d/.test(mdp)) {
    throw new ErreurMetier('Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.');
  }
  const [[role]] = await pool.query('SELECT id FROM roles WHERE nom = ?', [req.body.role]);
  if (!role) throw new ErreurMetier('Rôle invalide.');
  const hash = await bcrypt.hash(mdp, 10);
  const r = await enregistrer(async () => {
    try {
      return await pool.query(
        'INSERT INTO utilisateurs (nom, prenom, courriel, mot_de_passe, role_id, actif, date_creation) VALUES (?, ?, ?, ?, ?, 1, ?)',
        [nom, prenom, courriel.toLowerCase(), hash, role.id, new Date()]
      );
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw new ErreurMetier('Un compte existe déjà avec ce courriel.', 409);
      throw e;
    }
  });
  res.status(201).json({ id: r[0].insertId });
}));

/**
 * @swagger
 * /admin/utilisateurs/{id}:
 *   patch:
 *     tags: [Administration]
 *     summary: Changer le rôle ou activer / désactiver un compte
 *     description: Un administrateur ne peut pas modifier son propre rôle ni son propre statut.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant de l'utilisateur
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               role: { type: string, enum: [client, gestionnaire, administrateur] }
 *               actif: { type: boolean }
 *     responses:
 *       200:
 *         description: Utilisateur modifié
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ok' }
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
// Changement de rôle ou activation / désactivation d'un compte
router.patch('/utilisateurs/:id', a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Utilisateur introuvable.', 404);
  if (id === req.utilisateur.id) throw new ErreurMetier('Vous ne pouvez pas modifier votre propre rôle ou votre propre statut.', 409);
  const champs = [];
  const params = [];
  if (req.body.role !== undefined) {
    const [[role]] = await pool.query('SELECT id FROM roles WHERE nom = ?', [req.body.role]);
    if (!role) throw new ErreurMetier('Rôle invalide.');
    champs.push('role_id = ?'); params.push(role.id);
  }
  if (req.body.actif !== undefined) { champs.push('actif = ?'); params.push(req.body.actif ? 1 : 0); }
  if (!champs.length) throw new ErreurMetier('Aucune modification demandée.');
  const [r] = await pool.query(`UPDATE utilisateurs SET ${champs.join(', ')} WHERE id = ?`, [...params, id]);
  if (!r.affectedRows) throw new ErreurMetier('Utilisateur introuvable.', 404);
  res.json({ ok: true });
}));

/**
 * @swagger
 * /admin/commandes:
 *   get:
 *     tags: [Administration]
 *     summary: Lister les commandes (filtrables par client et par statut)
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: client_id
 *         schema: { type: integer }
 *       - in: query
 *         name: statut
 *         schema: { $ref: '#/components/schemas/StatutCommande' }
 *     responses:
 *       200:
 *         description: Liste des commandes
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 commandes:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Commande' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
// Commandes (filtrables par client et par statut)
router.get('/commandes', a(async (req, res) => {
  const where = [];
  const params = [];
  const client = entier(req.query.client_id);
  if (client) { where.push('c.utilisateur_id = ?'); params.push(client); }
  if (req.query.statut) {
    if (!STATUTS_COMMANDE.includes(req.query.statut)) throw new ErreurMetier('Statut invalide.');
    where.push('c.statut = ?'); params.push(req.query.statut);
  }
  res.json({ commandes: await charger(where.length ? where.join(' AND ') : '1 = 1', params) });
}));

/**
 * @swagger
 * /admin/transactions:
 *   get:
 *     tags: [Administration]
 *     summary: Transactions (paiements et remboursements)
 *     description: Liste fusionnée, triée de la plus récente à la plus ancienne.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Transactions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 transactions:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       type: { type: string, enum: [Paiement, Remboursement] }
 *                       id: { type: integer }
 *                       commande_id: { type: integer }
 *                       client: { type: string }
 *                       montant: { type: number }
 *                       statut: { type: string }
 *                       mode: { type: string }
 *                       motif: { type: string, nullable: true }
 *                       date: { type: string, format: date-time }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
// Transactions : paiements et remboursements
router.get('/transactions', a(async (req, res) => {
  const [paiements] = await pool.query(
    `SELECT p.id, p.commande_id, p.montant, p.mode, p.statut, p.date_paiement AS date, p.motif,
            CONCAT(u.prenom, ' ', u.nom) AS client
       FROM paiements p JOIN commandes c ON c.id = p.commande_id JOIN utilisateurs u ON u.id = c.utilisateur_id`
  );
  const [rembs] = await pool.query(
    `SELECT r.id, r.commande_id, r.montant, r.date_remboursement AS date, CONCAT(u.prenom, ' ', u.nom) AS client
       FROM remboursements r JOIN commandes c ON c.id = r.commande_id JOIN utilisateurs u ON u.id = c.utilisateur_id`
  );
  const transactions = [
    ...paiements.map((p) => ({ type: 'Paiement', id: p.id, commande_id: p.commande_id, client: p.client, montant: Number(p.montant), statut: p.statut, mode: p.mode, motif: p.motif, date: p.date })),
    ...rembs.map((r) => ({ type: 'Remboursement', id: r.id, commande_id: r.commande_id, client: r.client, montant: Number(r.montant), statut: 'Remboursé', mode: 'Remboursement simulé', motif: null, date: r.date }))
  ].sort((x, y) => new Date(y.date) - new Date(x.date));
  res.json({ transactions });
}));

// Statistiques : chiffre d'affaires (paiements acceptés moins remboursements), produits les plus vendus, etc.
const STATUTS_VENTE = "('Confirmée','En préparation','Expédiée','Livrée')";

/**
 * @swagger
 * /admin/statistiques:
 *   get:
 *     tags: [Administration]
 *     summary: Statistiques de vente
 *     description: Chiffre d'affaires (paiements acceptés moins remboursements), commandes par statut, produits les plus vendus, ventes par catégorie et ruptures.
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Statistiques
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 revenus_bruts: { type: number }
 *                 remboursements: { type: number }
 *                 nombre_paiements_acceptes: { type: integer }
 *                 nombre_remboursements: { type: integer }
 *                 chiffre_affaires: { type: number }
 *                 commandes_par_statut:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       statut: { type: string }
 *                       nombre: { type: integer }
 *                 produits_plus_vendus:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       nom: { type: string }
 *                       marque: { type: string, nullable: true }
 *                       quantite_vendue: { type: integer }
 *                       montant: { type: number }
 *                 ventes_par_categorie:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer }
 *                       nom: { type: string }
 *                       quantite_vendue: { type: integer }
 *                       montant: { type: number }
 *                 ruptures:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/ElementNomme' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
router.get('/statistiques', a(async (req, res) => {
  const [[paye]] = await pool.query("SELECT COALESCE(SUM(montant), 0) AS total, COUNT(*) AS nombre FROM paiements WHERE statut = 'Accepté'");
  const [[rembourse]] = await pool.query('SELECT COALESCE(SUM(montant), 0) AS total, COUNT(*) AS nombre FROM remboursements');
  const [parStatut] = await pool.query('SELECT statut, COUNT(*) AS nombre FROM commandes GROUP BY statut');
  const [plusVendus] = await pool.query(
    `SELECT p.id, p.nom, m.nom AS marque, SUM(d.quantite) AS quantite_vendue, SUM(d.quantite * d.prix_unitaire) AS montant
       FROM details_commande d
       JOIN commandes c ON c.id = d.commande_id AND c.statut IN ${STATUTS_VENTE}
       JOIN produits p ON p.id = d.produit_id
       LEFT JOIN marques m ON m.id = p.marque_id
      GROUP BY p.id, p.nom, m.nom ORDER BY quantite_vendue DESC, p.nom LIMIT 10`
  );
  const [parCategorie] = await pool.query(
    `SELECT cat.id, cat.nom, SUM(d.quantite) AS quantite_vendue, SUM(d.quantite * d.prix_unitaire) AS montant
       FROM details_commande d
       JOIN commandes c ON c.id = d.commande_id AND c.statut IN ${STATUTS_VENTE}
       JOIN produits p ON p.id = d.produit_id
       JOIN categories_produit cat ON cat.id = p.categorie_id
      GROUP BY cat.id, cat.nom ORDER BY montant DESC`
  );
  const [ruptures] = await pool.query('SELECT id, nom FROM produits WHERE actif = 1 AND quantite_stock = 0 ORDER BY nom');

  const total = Math.round(Number(paye.total) * 100);
  const rembTotal = Math.round(Number(rembourse.total) * 100);
  res.json({
    revenus_bruts: total / 100,
    remboursements: rembTotal / 100,
    nombre_paiements_acceptes: paye.nombre,
    nombre_remboursements: rembourse.nombre,
    chiffre_affaires: (total - rembTotal) / 100,
    commandes_par_statut: STATUTS_COMMANDE.map((s) => ({
      statut: s, nombre: Number((parStatut.find((x) => x.statut === s) || { nombre: 0 }).nombre)
    })),
    produits_plus_vendus: plusVendus.map((p) => ({ ...p, quantite_vendue: Number(p.quantite_vendue), montant: Number(p.montant) })),
    ventes_par_categorie: parCategorie.map((c) => ({ ...c, quantite_vendue: Number(c.quantite_vendue), montant: Number(c.montant) })),
    ruptures
  });
}));

module.exports = router;
