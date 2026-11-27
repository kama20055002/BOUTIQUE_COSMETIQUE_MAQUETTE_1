// Confirmation d'achat / facture consultable et imprimable.
(async function () {
  await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');
  let c;
  try { c = (await API.get('/api/commandes/' + encodeURIComponent(UI.param('id')))).commande; }
  catch (e) { cible.innerHTML = '<div class="vide"><h3>Facture introuvable</h3><a class="btn" href="/pages/commandes.html">Mes commandes</a></div>'; return; }

  const paiement = c.paiements.find((p) => p.statut === 'Accepté');
  if (!paiement) {
    cible.innerHTML = `<div class="vide"><h3>Aucune facture disponible</h3><p>Cette commande n'a pas de paiement accepté.</p><a class="btn" href="/pages/commandes.html">Mes commandes</a></div>`;
    return;
  }
  const numero = 'F-' + String(c.id).padStart(6, '0');
  document.title = `Facture ${numero} — ÉCLAT`;

  cible.innerHTML = `
    <div class="no-print" style="max-width:860px;margin:0 auto 20px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center">
      <div>${c.statut === 'Annulée' ? '' : '<span class="badge ok">Paiement accepté — commande confirmée</span>'}</div>
      <div class="actions"><a class="btn secondaire petit" href="/pages/commandes.html">Mes commandes</a><button class="btn petit" onclick="window.print()">Imprimer</button></div>
    </div>
    <article class="facture">
      <div class="facture-tete">
        <div><span class="logo" style="padding:0">ÉCLAT</span><div class="petit discret">Boutique de cosmétiques en ligne</div></div>
        <div style="text-align:right"><h1>Facture</h1><div>${numero}</div><div class="petit discret">${UI.date(paiement.date_paiement)}</div></div>
      </div>
      <div class="bloc-info">
        <div><h4>Facturé à</h4>${UI.esc(c.client.prenom)} ${UI.esc(c.client.nom)}<br>${UI.esc(c.client.courriel)}</div>
        <div><h4>Livraison</h4>${UI.esc(c.livraison.adresse)}<br>${UI.esc(c.livraison.ville)}, ${UI.esc(c.livraison.province)} ${UI.esc(c.livraison.code_postal)}</div>
        <div><h4>Commande</h4>n° ${c.id} — ${UI.date(c.date_commande)}<br>Statut : ${UI.esc(c.statut)}</div>
        <div><h4>Paiement</h4>${UI.esc(paiement.mode)} — ${UI.esc(paiement.statut)}<br>Transaction n° ${paiement.id}</div>
      </div>
      <table class="tableau">
        <thead><tr><th>Produit</th><th class="num">Prix unitaire</th><th class="num">Qté</th><th class="num">Total</th></tr></thead>
        <tbody>${c.articles.map((a) => `<tr><td>${UI.esc(a.nom)}${a.marque ? `<br><span class="petit discret">${UI.esc(a.marque)}</span>` : ''}</td>
          <td class="num">${UI.argent(a.prix_unitaire)}</td><td class="num">${a.quantite}</td><td class="num">${UI.argent(a.total_ligne)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="facture-totaux">
        <div class="recap-ligne"><span>Sous-total</span><span>${UI.argent(c.sous_total)}</span></div>
        <div class="recap-ligne"><span>Frais de livraison</span><span>${UI.argent(c.frais_livraison)}</span></div>
        <div class="recap-ligne total"><span>Total payé</span><span>${UI.argent(c.montant_total)}</span></div>
        <p class="recap-note">Tous les prix incluent les taxes applicables.</p>
        ${c.remboursement ? `<div class="recap-ligne" style="color:var(--erreur)"><span>Remboursement simulé</span><span>− ${UI.argent(c.remboursement.montant)}</span></div>` : ''}
      </div>
      <p class="petit discret" style="margin-top:36px">Paiement simulé : aucune donnée bancaire n'a été saisie ni conservée.</p>
    </article>`;
})();
