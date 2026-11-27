// Gestion des quantités : réservation temporaire pendant le paiement,
// déduction définitive à la confirmation, libération ou rétablissement ensuite.
const { pool, transaction } = require('../db/connexion');
const { ErreurMetier } = require('./outils');
const historique = require('./historique');

async function lignesCommande(conn, commandeId) {
  const [lignes] = await conn.query(
    `SELECT d.produit_id, d.quantite, p.nom
       FROM details_commande d JOIN produits p ON p.id = d.produit_id
      WHERE d.commande_id = ? ORDER BY d.produit_id`,
    [commandeId]
  );
  return lignes;
}

// Vérifie puis réserve temporairement les quantités de la commande.
async function reserver(conn, commandeId) {
  for (const l of await lignesCommande(conn, commandeId)) {
    const [[p]] = await conn.query(
      'SELECT quantite_stock, quantite_reservee, actif FROM produits WHERE id = ? FOR UPDATE',
      [l.produit_id]
    );
    const dispo = p.quantite_stock - p.quantite_reservee;
    if (!p.actif || dispo < l.quantite) {
      throw new ErreurMetier(
        `Stock insuffisant pour « ${l.nom} » (quantité disponible : ${Math.max(dispo, 0)}).`, 409
      );
    }
    await conn.query('UPDATE produits SET quantite_reservee = quantite_reservee + ? WHERE id = ?', [l.quantite, l.produit_id]);
  }
}

// Libère les quantités réservées (paiement refusé, expiré ou commande annulée avant paiement).
async function liberer(conn, commandeId) {
  for (const l of await lignesCommande(conn, commandeId)) {
    await conn.query(
      'UPDATE produits SET quantite_reservee = GREATEST(quantite_reservee - ?, 0) WHERE id = ?',
      [l.quantite, l.produit_id]
    );
  }
}

// Paiement accepté : le stock est définitivement déduit et la réservation est retirée.
async function confirmer(conn, commandeId) {
  for (const l of await lignesCommande(conn, commandeId)) {
    await conn.query(
      `UPDATE produits
          SET quantite_stock = quantite_stock - ?,
              quantite_reservee = GREATEST(quantite_reservee - ?, 0)
        WHERE id = ?`,
      [l.quantite, l.quantite, l.produit_id]
    );
  }
}

// Annulation d'une commande confirmée avant expédition : les quantités reviennent en stock.
async function retablir(conn, commandeId) {
  for (const l of await lignesCommande(conn, commandeId)) {
    await conn.query('UPDATE produits SET quantite_stock = quantite_stock + ? WHERE id = ?', [l.quantite, l.produit_id]);
  }
}

// Marque un paiement « En attente » comme refusé (délai expiré) et libère les quantités.
async function expirerPaiement(conn, paiement) {
  await conn.query(
    "UPDATE paiements SET statut = 'Refusé', motif = 'Délai de paiement expiré' WHERE id = ?",
    [paiement.id]
  );
  await liberer(conn, paiement.commande_id);
  await historique.ajouter(conn, {
    commandeId: paiement.commande_id,
    evenement: 'Paiement expiré',
    description: `Le paiement n° ${paiement.id} a expiré. Les quantités réservées ont été libérées.`
  });
}

// Libère toutes les réservations dont le délai de paiement est dépassé.
async function libererExpirees() {
  const [expires] = await pool.query(
    "SELECT id, commande_id FROM paiements WHERE statut = 'En attente' AND expire_le IS NOT NULL AND expire_le < ?",
    [new Date()]
  );
  for (const e of expires) {
    try {
      await transaction(async (conn) => {
        // Même ordre de verrouillage partout : commande, puis paiement, puis produits.
        await conn.query('SELECT id FROM commandes WHERE id = ? FOR UPDATE', [e.commande_id]);
        const [[p]] = await conn.query('SELECT id, commande_id, statut FROM paiements WHERE id = ? FOR UPDATE', [e.id]);
        if (p && p.statut === 'En attente') await expirerPaiement(conn, p);
      });
    } catch (err) {
      console.error('Libération d\'une réservation expirée impossible :', err.message);
    }
  }
}

module.exports = { reserver, liberer, confirmer, retablir, expirerPaiement, libererExpirees };
