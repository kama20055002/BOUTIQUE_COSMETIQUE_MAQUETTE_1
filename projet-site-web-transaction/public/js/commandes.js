(async function () {
  await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');
  const ETAPES = ['En attente de paiement', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée'];

  function suivi(statut) {
    if (statut === 'Annulée') return '';
    const rang = ETAPES.indexOf(statut);
    return `<div class="suivi" aria-label="Suivi de la commande">${ETAPES.map((e, i) =>
      `<div class="etape ${i <= rang ? 'fait' : ''}">${e === 'En attente de paiement' ? 'En attente' : e}</div>`).join('')}</div>`;
  }

  function carte(c) {
    const paye = c.paiements.find((p) => p.statut === 'Accepté');
    const dernier = c.paiements[c.paiements.length - 1];
    const annulable = ['En attente de paiement', 'Confirmée', 'En préparation'].includes(c.statut);
    const boutons = [];
    if (c.statut === 'En attente de paiement') boutons.push(`<a class="btn petit" href="/pages/paiement.html?commande=${c.id}">Payer la commande</a>`);
    if (paye) boutons.push(`<a class="btn secondaire petit" href="/pages/facture.html?id=${c.id}">Voir la facture</a>`);
    if (annulable) boutons.push(`<button class="btn danger petit" data-annuler="${c.id}">Annuler la commande</button>`);
    return `
    <article class="commande-carte">
      <div class="commande-entete">
        <div><span class="etiq">Commande</span><span class="valeur">n° ${c.id}</span></div>
        <div><span class="etiq">Date</span><span class="valeur">${UI.date(c.date_commande)}</span></div>
        <div><span class="etiq">Total</span><span class="valeur">${UI.argent(c.montant_total)}</span></div>
        <div><span class="etiq">Paiement</span>${dernier ? UI.badge(dernier.statut) : '<span class="discret">—</span>'}</div>
        <div><span class="etiq">Statut</span>${UI.badge(c.statut)}</div>
      </div>
      <div class="commande-corps">
        ${suivi(c.statut)}
        <div class="articles-commande" style="margin-top:14px">${c.articles.map((a) => `
          <div><a class="miniature" style="width:52px;height:52px" href="/pages/produit.html?id=${a.produit_id}">${window.Visuels.produitVisuel(a)}</a>
          <div style="flex:1"><div style="font-family:var(--serif);font-size:1.1rem;font-weight:600">${UI.esc(a.nom)}</div><span class="petit discret">${a.quantite} × ${UI.argent(a.prix_unitaire)}</span></div>
          <strong>${UI.argent(a.total_ligne)}</strong></div>`).join('')}</div>
        <p class="petit discret" style="margin:14px 0 0">Livraison : ${UI.esc(c.livraison.adresse)}, ${UI.esc(c.livraison.ville)}, ${UI.esc(c.livraison.province)} ${UI.esc(c.livraison.code_postal)}
          ${c.livraison.date_expedition ? ' · Expédiée le ' + UI.dateCourte(c.livraison.date_expedition) : ''}</p>
        ${c.remboursement ? `<div class="alerte info" style="margin:14px 0 0">Remboursement simulé de <strong>${UI.argent(c.remboursement.montant)}</strong> enregistré le ${UI.date(c.remboursement.date)}.</div>` : ''}
        ${c.statut === 'Expédiée' ? '<p class="petit discret" style="margin:12px 0 0">Une commande expédiée ne peut plus être annulée.</p>' : ''}
      </div>
      ${boutons.length ? `<div class="commande-pied">${boutons.join('')}</div>` : ''}
    </article>`;
  }

  async function charger() {
    try {
      const { commandes } = await API.get('/api/commandes');
      cible.innerHTML = commandes.length ? commandes.map(carte).join('')
        : '<div class="vide"><h3>Aucune commande pour le moment</h3><p>Vos achats apparaîtront ici.</p><a class="btn" href="/">Parcourir le catalogue</a></div>';
    } catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; }
  }

  cible.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-annuler]');
    if (!b) return;
    if (!confirm('Voulez-vous vraiment annuler cette commande ? Si elle est déjà payée, un remboursement sera enregistré.')) return;
    await UI.enCours(b, async () => {
      try { await API.post(`/api/commandes/${b.dataset.annuler}/annuler`); UI.toast('Commande annulée.', 'ok'); await charger(); }
      catch (err) { UI.toast(err.message, 'erreur'); await charger(); }
    });
  });

  charger();
})();
