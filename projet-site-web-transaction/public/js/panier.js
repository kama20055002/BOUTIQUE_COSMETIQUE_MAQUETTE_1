(async function () {
  await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');

  function dessiner(p) {
    if (!p.articles.length) {
      cible.innerHTML = '<div class="vide"><h3>Votre panier est vide</h3><p>Découvrez notre sélection de soins, de maquillage et de parfums.</p><a class="btn" href="/">Parcourir le catalogue</a></div>';
      return;
    }
    const probleme = p.articles.some((a) => a.probleme);
    const lignes = p.articles.map((a) => `
      <tr>
        <td><div class="ligne-produit">
          <a class="miniature" href="/pages/produit.html?id=${a.produit_id}">${window.Visuels.produitVisuel(a)}</a>
          <div><span class="marque">${UI.esc(a.marque || '')}</span><div class="nom">${UI.esc(a.nom)}</div>
          ${a.probleme ? `<span class="petit" style="color:var(--erreur)">${a.disponible <= 0 ? 'Rupture de stock' : 'Seulement ' + a.disponible + ' disponible(s)'}</span>` : ''}</div>
        </div></td>
        <td class="num">${UI.argent(a.prix_unitaire)}</td>
        <td><div class="quantite" data-id="${a.produit_id}">
          <button type="button" data-delta="-1" aria-label="Diminuer">−</button>
          <input type="number" min="1" max="99" value="${a.quantite}" aria-label="Quantité de ${UI.esc(a.nom)}">
          <button type="button" data-delta="1" aria-label="Augmenter">+</button></div></td>
        <td class="num"><strong>${UI.argent(a.total_ligne)}</strong></td>
        <td class="num"><button class="lien petit discret" data-supprimer="${a.produit_id}">Supprimer</button></td>
      </tr>`).join('');
    cible.innerHTML = `
      ${probleme ? '<div class="alerte attention">Certains produits ne sont plus disponibles dans la quantité demandée. Ajustez votre panier pour continuer.</div>' : ''}
      <div class="deux-colonnes">
        <div class="defile"><table class="tableau">
          <thead><tr><th>Produit</th><th class="num">Prix</th><th>Quantité</th><th class="num">Total</th><th></th></tr></thead>
          <tbody>${lignes}</tbody></table></div>
        <aside class="recap">
          <h3>Récapitulatif</h3>
          <div class="recap-ligne"><span>Sous-total (${p.nombre_articles} article${p.nombre_articles > 1 ? 's' : ''})</span><span>${UI.argent(p.sous_total)}</span></div>
          <div class="recap-ligne discret"><span>Frais de livraison</span><span>${UI.argent(p.frais_livraison)}</span></div>
          <div class="recap-ligne total"><span>Total estimé</span><span>${UI.argent(p.sous_total + p.frais_livraison)}</span></div>
          <p class="recap-note">Prix taxes incluses. Les frais de livraison sont ajoutés au montant de la commande ; le montant final est confirmé à l'étape suivante.</p>
          <a class="btn plein ${probleme ? 'disabled' : ''}" ${probleme ? 'aria-disabled="true" style="pointer-events:none;opacity:.45"' : 'href="/pages/commande.html"'}>Passer la commande</a>
        </aside>
      </div>`;
  }

  async function agir(fn) {
    try { dessiner(await fn()); UI.majCompteurPanier(); }
    catch (e) { UI.toast(e.message, 'erreur'); charger(); }
  }
  async function charger() {
    try { dessiner(await API.get('/api/panier')); }
    catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; }
  }

  cible.addEventListener('click', (e) => {
    const sup = e.target.closest('[data-supprimer]');
    if (sup) return agir(() => API.del('/api/panier/articles/' + sup.dataset.supprimer));
    const btn = e.target.closest('[data-delta]');
    if (btn) {
      const bloc = btn.closest('.quantite');
      const q = Number(bloc.querySelector('input').value) + Number(btn.dataset.delta);
      if (q < 1) return;
      agir(() => API.patch('/api/panier/articles/' + bloc.dataset.id, { quantite: q }));
    }
  });
  cible.addEventListener('change', (e) => {
    const bloc = e.target.closest('.quantite');
    if (!bloc) return;
    const q = Math.max(1, Math.min(99, Math.floor(Number(e.target.value) || 1)));
    agir(() => API.patch('/api/panier/articles/' + bloc.dataset.id, { quantite: q }));
  });

  charger();
})();
