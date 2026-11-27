// Historique : trace des événements liés aux commandes et aux transactions.
async function ajouter(conn, { commandeId = null, utilisateurId = null, evenement, description }) {
  await conn.query(
    'INSERT INTO historique (commande_id, utilisateur_id, evenement, description, date_evenement) VALUES (?, ?, ?, ?, ?)',
    [commandeId, utilisateurId, evenement, description, new Date()]
  );
}

module.exports = { ajouter };
