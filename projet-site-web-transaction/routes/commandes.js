// Commandes du client authentifié (monté sur /api).
const express = require('express');
const { transaction } = require('../db/connexion');
const { a, ErreurMetier, entier, texte, cents, dollars } = require('../lib/outils');
const { authentifier, exigerRole } = require('../middleware/auth');
const { charger } = require('../lib/commandes');
const stock = require('../lib/stock');
const historique = require('../lib/historique');

const router = express.Router();
const garde = [authentifier, exigerRole('client')];

// Création d'une commande à partir du panier.
/**
 * @swagger
 * /commandes:
 *   post:
 *     tags: [Commandes]
 *     summary: Créer une commande à partir du panier
 *     description: Le montant est entièrement recalculé côté serveur. La commande est créée « En attente de paiement » et le panier est vidé.
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [adresse, ville, province, code_postal]
 *             properties:
 *               adresse: { type: string, minLength: 3, maxLength: 200 }
 *               ville: { type: string, minLength: 2, maxLength: 100 }
 *               province: { type: string, minLength: 2, maxLength: 100 }
 *               code_postal: { type: string, minLength: 3, maxLength: 12 }
 *     responses:
 *       201:
 *         description: Commande créée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 commande: { $ref: '#/components/schemas/Commande' }
 *       400:
 *         $ref: '#/components/responses/Invalide'
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
// Le montant est entièrement recalculé côté serveur à partir des prix de la base de données.
router.post('/commandes', garde, a(async (req, res) => {
  const adresse = texte(req.body.adresse, 3, 200);
  const ville = texte(req.body.ville, 2, 100);
  const province = texte(req.body.province, 2, 100);
  const codePostal = texte(req.body.code_postal, 3, 12);
  if (!adresse || !ville || !province || !codePostal) {
    throw new ErreurMetier('Veuillez renseigner une adresse de livraison complète et valide.');
  }
  const uid = req.utilisateur.id;
  const fraisCents = cents(process.env.FRAIS_LIVRAISON || 0);
  await stock.libererExpirees();

  const commandeId = await transaction(async (conn) => {
    const [[panier]] = await conn.query('SELECT id FROM paniers WHERE utilisateur_id = ?', [uid]);
    const [lignes] = panier ? await conn.query(
      `SELECT dp.produit_id, dp.quantite, p.nom, p.prix, p.actif, p.quantite_stock, p.quantite_reservee
         FROM details_panier dp JOIN produits p ON p.id = dp.produit_id
        WHERE dp.panier_id = ? ORDER BY dp.produit_id FOR UPDATE`,
      [panier.id]
    ) : [[]];
    if (!lignes.length) throw new ErreurMetier('Votre panier est vide.');

    // Vérification des quantités disponibles
    let sousTotal = 0;
    for (const l of lignes) {
      const dispo = l.quantite_stock - l.quantite_reservee;
      if (!l.actif || dispo <= 0) throw new ErreurMetier(`« ${l.nom} » est en rupture de stock. Retirez-le de votre panier.`, 409);
      if (l.quantite > dispo) throw new ErreurMetier(`Quantité demandée supérieure au stock disponible (${dispo}) pour « ${l.nom} ».`, 409);
      sousTotal += cents(l.prix) * l.quantite;
    }
    const total = sousTotal + fraisCents; // prix taxes incluses + frais de livraison

    const [c] = await conn.query(
      `INSERT INTO commandes (utilisateur_id, date_commande, sous_total, frais_livraison, montant_total, statut)
       VALUES (?, ?, ?, ?, ?, 'En attente de paiement')`,
      [uid, new Date(), dollars(sousTotal), dollars(fraisCents), dollars(total)]
    );
    for (const l of lignes) {
      await conn.query(
        'INSERT INTO details_commande (commande_id, produit_id, quantite, prix_unitaire) VALUES (?, ?, ?, ?)',
        [c.insertId, l.produit_id, l.quantite, l.prix]
      );
    }
    await conn.query(
      "INSERT INTO livraisons (commande_id, adresse, ville, province, code_postal, statut) VALUES (?, ?, ?, ?, ?, 'En attente de paiement')",
      [c.insertId, adresse, ville, province, codePostal]
    );
    await conn.query('DELETE FROM details_panier WHERE panier_id = ?', [panier.id]);
    await historique.ajouter(conn, {
      commandeId: c.insertId, utilisateurId: uid, evenement: 'Commande créée',
      description: `Commande créée, en attente de paiement (${dollars(total).toFixed(2)} $).`
    });
    return c.insertId;
  });

  const [commande] = await charger('c.id = ?', [commandeId]);
  res.status(201).json({ commande });
}));

/**
 * @swagger
 * /commandes:
 *   get:
 *     tags: [Commandes]
 *     summary: Historique des commandes du client
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Commandes du client connecté (plus récentes d'abord)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 commandes:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Commande' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 */
// Liste des commandes du client (suivi et historique d'achats)
router.get('/commandes', garde, a(async (req, res) => {
  await stock.libererExpirees();
  res.json({ commandes: await charger('c.utilisateur_id = ?', [req.utilisateur.id]) });
}));

/**
 * @swagger
 * /commandes/{id}:
 *   get:
 *     tags: [Commandes]
 *     summary: Détail d'une commande du client
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant de la commande
 *     responses:
 *       200:
 *         description: Commande trouvée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 commande: { $ref: '#/components/schemas/Commande' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 */
router.get('/commandes/:id', garde, a(async (req, res) => {
  const id = entier(req.params.id);
  const [commande] = id ? await charger('c.id = ? AND c.utilisateur_id = ?', [id, req.utilisateur.id]) : [];
  if (!commande) throw new ErreurMetier('Commande introuvable.', 404);
  res.json({ commande });
}));

/**
 * @swagger
 * /commandes/{id}/annuler:
 *   post:
 *     tags: [Commandes]
 *     summary: Annuler une commande avant expédition
 *     description: Si la commande était payée, le stock est rétabli et un remboursement simulé est enregistré.
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Identifiant de la commande
 *     responses:
 *       200:
 *         description: Commande annulée
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 commande: { $ref: '#/components/schemas/Commande' }
 *       401:
 *         $ref: '#/components/responses/NonAuthentifie'
 *       403:
 *         $ref: '#/components/responses/Interdit'
 *       404:
 *         $ref: '#/components/responses/Introuvable'
 *       409:
 *         $ref: '#/components/responses/Conflit'
 */
// Annulation avant expédition. Si la commande était payée : stock rétabli + remboursement simulé.
router.post('/commandes/:id/annuler', garde, a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Commande introuvable.', 404);
  const uid = req.utilisateur.id;

  await transaction(async (conn) => {
    const [[c]] = await conn.query('SELECT id, utilisateur_id, statut FROM commandes WHERE id = ? FOR UPDATE', [id]);
    if (!c || c.utilisateur_id !== uid) throw new ErreurMetier('Commande introuvable.', 404);
    if (c.statut === 'Annulée') throw new ErreurMetier('Cette commande est déjà annulée.', 409);
    if (!['En attente de paiement', 'Confirmée', 'En préparation'].includes(c.statut)) {
      throw new ErreurMetier('Une commande expédiée ne peut plus être annulée.', 409);
    }

    if (c.statut === 'En attente de paiement') {
      // Aucun paiement accepté : on referme le paiement en cours s'il y en a un et on libère les quantités.
      const [[enCours]] = await conn.query(
        "SELECT id, commande_id FROM paiements WHERE commande_id = ? AND statut = 'En attente' FOR UPDATE", [id]
      );
      if (enCours) {
        await conn.query("UPDATE paiements SET statut = 'Refusé', motif = 'Commande annulée' WHERE id = ?", [enCours.id]);
        await stock.liberer(conn, id);
      }
      await historique.ajouter(conn, {
        commandeId: id, utilisateurId: uid, evenement: 'Commande annulée',
        description: 'Commande annulée avant paiement.'
      });
    } else {
      // Commande payée : les quantités reviennent en stock et le remboursement simulé est enregistré.
      const [[paye]] = await conn.query(
        "SELECT id, montant FROM paiements WHERE commande_id = ? AND statut = 'Accepté' ORDER BY id DESC LIMIT 1 FOR UPDATE", [id]
      );
      if (!paye) throw new Error(`Commande ${id} confirmée sans paiement accepté.`);
      await stock.retablir(conn, id);
      await conn.query(
        'INSERT INTO remboursements (paiement_id, commande_id, montant, date_remboursement) VALUES (?, ?, ?, ?)',
        [paye.id, id, paye.montant, new Date()]
      );
      await historique.ajouter(conn, {
        commandeId: id, utilisateurId: uid, evenement: 'Commande annulée et remboursée',
        description: `Commande annulée avant expédition. Remboursement simulé de ${Number(paye.montant).toFixed(2)} $ enregistré.`
      });
    }
    await conn.query("UPDATE commandes SET statut = 'Annulée' WHERE id = ?", [id]);
    await conn.query("UPDATE livraisons SET statut = 'Annulée' WHERE commande_id = ?", [id]);
  });

  const [commande] = await charger('c.id = ?', [id]);
  res.json({ commande });
}));

module.exports = router;
