(async function () {
  await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');
  try {
    const { paiements, remboursements } = await API.get('/api/paiements');
    if (!paiements.length) {
      cible.innerHTML = '<div class="vide"><h3>Aucun paiement</h3><p>Vos transactions apparaîtront ici.</p></div>';
      return;
    }
    const lignes = [
      ...paiements.map((p) => ({ date: p.date_paiement, cmd: p.commande_id, type: 'Paiement', mode: p.mode, montant: p.montant, statut: p.statut, note: p.motif || '' })),
      ...remboursements.map((r) => ({ date: r.date_remboursement, cmd: r.commande_id, type: 'Remboursement', mode: 'Remboursement simulé', montant: -r.montant, statut: 'Remboursé', note: '' }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    cible.innerHTML = `<div class="defile"><table class="tableau">
      <thead><tr><th>Date</th><th>Commande</th><th>Type</th><th>Mode</th><th class="num">Montant</th><th>Statut</th><th>Détail</th></tr></thead>
      <tbody>${lignes.map((l) => `<tr>
        <td>${UI.date(l.date)}</td><td><a href="/pages/commandes.html">n° ${l.cmd}</a></td><td>${l.type}</td><td>${UI.esc(l.mode)}</td>
        <td class="num">${UI.argent(l.montant)}</td><td>${UI.badge(l.statut)}</td><td class="petit discret">${UI.esc(l.note)}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; }
})();
