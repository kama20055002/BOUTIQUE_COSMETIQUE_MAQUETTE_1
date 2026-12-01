// Paiement simulé du client authentifié (monté sur /api).
// Aucune donnée bancaire n'est saisie, transmise ni conservée : le client choisit simplement
// de simuler un paiement accepté ou refusé.
const express = require('express');
const { pool, transaction } = require('../db/connexion');
const { a, ErreurMetier, entier } = require('../lib/outils');
const { authentifier, exigerRole } = require('../middleware/auth');
const stock = require('../lib/stock');
const historique = require('../lib/historique');

const router = express.Router();
const garde = [authentifier, exigerRole('client')];

// Démarre le paiement d'une commande : vérifie et réserve temporairement les quantités.
router.post('/commandes/:id/paiement', garde, a(async (req, res) => {
  const id = entier(req.params.id);
  if (!id) throw new ErreurMetier('Commande introuvable.', 404);
  const uid = req.utilisateur.id;
  await stock.libererExpirees();
  const minutes = Number(process.env.DUREE_RESERVATION_MIN || 10);

  const paiement = await transaction(async (conn) => {
    const [[c]] = await conn.query('SELECT id, utilisateur_id, statut, montant_total FROM commandes WHERE id = ? FOR UPDATE', [id]);
    if (!c || c.utilisateur_id !== uid) throw new ErreurMetier('Commande introuvable.', 404);
    if (c.statut !== 'En attente de paiement') throw new ErreurMetier('Cette commande n\'est plus en attente de paiement.', 409);

    const [[existant]] = await conn.query(
      "SELECT id, commande_id, montant, statut, expire_le FROM paiements WHERE commande_id = ? AND statut = 'En attente' FOR UPDATE", [id]
    );
    if (existant) {
      if (new Date(existant.expire_le) > new Date()) {
        return { id: existant.id, montant: Number(existant.montant), statut: existant.statut, expire_le: existant.expire_le };
      }
      await stock.expirerPaiement(conn, existant);
    }

    await stock.reserver(conn, id); // refuse si le stock n'est plus suffisant
    const maintenant = new Date();
    const expire = new Date(maintenant.getTime() + minutes * 60 * 1000);
    const [p] = await conn.query(
      "INSERT INTO paiements (commande_id, montant, mode, statut, date_paiement, expire_le) VALUES (?, ?, 'Carte (simulé)', 'En attente', ?, ?)",
      [id, c.montant_total, maintenant, expire]
    );
    await historique.ajouter(conn, {
      commandeId: id, utilisateurId: uid, evenement: 'Paiement démarré',
      description: `Paiement n° ${p.insertId} démarré. Quantités réservées pendant ${minutes} minutes.`
    });
    return { id: p.insertId, montant: Number(c.montant_total), statut: 'En attente', expire_le: expire };
  });
  res.status(201).json({ paiement });
}));

// Résultat du paiement simulé : « accepte » ou « refuse ».
router.post('/paiements/:id/resultat', garde, a(async (req, res) => {
  const id = entier(req.params.id);
  const choix = req.body.resultat;
  if (!id) throw new ErreurMetier('Paiement introuvable.', 404);
  if (choix !== 'accepte' && choix !== 'refuse') throw new ErreurMetier('Résultat de paiement invalide.');
  const uid = req.utilisateur.id;

  const issue = await transaction(async (conn) => {
    const [[p0]] = await conn.query('SELECT commande_id FROM paiements WHERE id = ?', [id]);
    if (!p0) throw new ErreurMetier('Paiement introuvable.', 404);
    // Ordre de verrouillage : commande, puis paiement, puis produits.
    const [[c]] = await conn.query('SELECT id, utilisateur_id, statut FROM commandes WHERE id = ? FOR UPDATE', [p0.commande_id]);
    if (!c || c.utilisateur_id !== uid) throw new ErreurMetier('Paiement introuvable.', 404);
    const [[p]] = await conn.query('SELECT id, commande_id, statut, expire_le FROM paiements WHERE id = ? FOR UPDATE', [id]);
    if (p.statut !== 'En attente' || c.statut !== 'En attente de paiement') {
      throw new ErreurMetier('Ce paiement a déjà été traité.', 409);
    }
    if (p.expire_le && new Date(p.expire_le) < new Date()) {
      await stock.expirerPaiement(conn, p);
      return { expire: true };
    }

    if (choix === 'accepte') {
      await stock.confirmer(conn, c.id); // le stock est définitivement déduit
      await conn.query("UPDATE paiements SET statut = 'Accepté', date_paiement = ?, motif = NULL WHERE id = ?", [new Date(), p.id]);
      await conn.query("UPDATE commandes SET statut = 'Confirmée' WHERE id = ?", [c.id]);
      await conn.query("UPDATE livraisons SET statut = 'Confirmée' WHERE commande_id = ?", [c.id]);
      await historique.ajouter(conn, {
        commandeId: c.id, utilisateurId: uid, evenement: 'Paiement accepté',
        description: `Paiement n° ${p.id} accepté. Commande confirmée.`
      });
    } else {
      await conn.query("UPDATE paiements SET statut = 'Refusé', motif = 'Paiement refusé (simulation)' WHERE id = ?", [p.id]);
      await stock.liberer(conn, c.id); // les quantités réservées sont libérées
      await historique.ajouter(conn, {
        commandeId: c.id, utilisateurId: uid, evenement: 'Paiement refusé',
        description: `Paiement n° ${p.id} refusé. Commande non confirmée, quantités libérées.`
      });
    }
    return { expire: false, commande_id: c.id };
  });

  if (issue.expire) {
    throw new ErreurMetier('Le délai de paiement est expiré. Les quantités réservées ont été libérées.', 410);
  }
  res.json({ resultat: choix === 'accepte' ? 'Accepté' : 'Refusé', commande_id: issue.commande_id });
}));

// Historique des paiements du client (avec les remboursements éventuels)
router.get('/paiements', garde, a(async (req, res) => {
  await stock.libererExpirees();
  const [paiements] = await pool.query(
    `SELECT p.id, p.commande_id, p.montant, p.mode, p.statut, p.date_paiement, p.motif
       FROM paiements p JOIN commandes c ON c.id = p.commande_id
      WHERE c.utilisateur_id = ? ORDER BY p.id DESC`,
    [req.utilisateur.id]
  );
  const [remboursements] = await pool.query(
    `SELECT r.id, r.commande_id, r.montant, r.date_remboursement
       FROM remboursements r JOIN commandes c ON c.id = r.commande_id
      WHERE c.utilisateur_id = ? ORDER BY r.id DESC`,
    [req.utilisateur.id]
  );
  res.json({
    paiements: paiements.map((p) => ({ ...p, montant: Number(p.montant) })),
    remboursements: remboursements.map((r) => ({ ...r, montant: Number(r.montant) }))
  });
}));

module.exports = router;
