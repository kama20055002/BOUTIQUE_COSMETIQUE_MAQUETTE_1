// Chargement des commandes avec leurs articles, livraison, paiements et remboursement.
const { pool } = require('../db/connexion');

async function charger(where = '1 = 1', params = []) {
  const [commandes] = await pool.query(
    `SELECT c.id, c.utilisateur_id, c.date_commande, c.sous_total, c.frais_livraison, c.montant_total, c.statut,
            u.nom AS client_nom, u.prenom AS client_prenom, u.courriel AS client_courriel,
            l.adresse, l.ville, l.province, l.code_postal, l.date_expedition, l.statut AS livraison_statut
       FROM commandes c
       JOIN utilisateurs u ON u.id = c.utilisateur_id
       LEFT JOIN livraisons l ON l.commande_id = c.id
      WHERE ${where}
      ORDER BY c.id DESC`,
    params
  );
  if (commandes.length === 0) return [];
  const ids = commandes.map((c) => c.id);

  const [articles] = await pool.query(
    `SELECT d.commande_id, d.produit_id, p.nom, p.image, m.nom AS marque, d.quantite, d.prix_unitaire
       FROM details_commande d
       JOIN produits p ON p.id = d.produit_id
       LEFT JOIN marques m ON m.id = p.marque_id
      WHERE d.commande_id IN (?) ORDER BY d.id`,
    [ids]
  );
  const [paiements] = await pool.query(
    `SELECT id, commande_id, montant, mode, statut, date_paiement, expire_le, motif
       FROM paiements WHERE commande_id IN (?) ORDER BY id`,
    [ids]
  );
  const [remboursements] = await pool.query(
    'SELECT id, commande_id, paiement_id, montant, date_remboursement FROM remboursements WHERE commande_id IN (?)',
    [ids]
  );

  return commandes.map((c) => ({
    id: c.id,
    date_commande: c.date_commande,
    statut: c.statut,
    sous_total: Number(c.sous_total),
    frais_livraison: Number(c.frais_livraison),
    montant_total: Number(c.montant_total),
    client: { id: c.utilisateur_id, nom: c.client_nom, prenom: c.client_prenom, courriel: c.client_courriel },
    livraison: {
      adresse: c.adresse, ville: c.ville, province: c.province, code_postal: c.code_postal,
      date_expedition: c.date_expedition, statut: c.livraison_statut
    },
    articles: articles.filter((x) => x.commande_id === c.id).map((x) => ({
      produit_id: x.produit_id, nom: x.nom, image: x.image, marque: x.marque,
      quantite: x.quantite, prix_unitaire: Number(x.prix_unitaire),
      total_ligne: Math.round(Number(x.prix_unitaire) * 100 * x.quantite) / 100
    })),
    paiements: paiements.filter((p) => p.commande_id === c.id).map((p) => ({
      id: p.id, montant: Number(p.montant), mode: p.mode, statut: p.statut,
      date_paiement: p.date_paiement, expire_le: p.expire_le, motif: p.motif
    })),
    remboursement: (() => {
      const r = remboursements.find((x) => x.commande_id === c.id);
      return r ? { id: r.id, montant: Number(r.montant), date: r.date_remboursement } : null;
    })()
  }));
}

module.exports = { charger };
