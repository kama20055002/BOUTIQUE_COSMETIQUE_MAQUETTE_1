(async function () {
  const u = await UI.init();
  const cible = document.getElementById('fiche');
  const id = UI.param('id');
  let p;
  try {
    p = (await API.get('/api/produits/' + encodeURIComponent(id), { silencieux: true })).produit;
  } catch (e) {
    cible.innerHTML = `<div class="vide"><h3>Produit introuvable</h3><p>${UI.esc(e.message)}</p><a class="btn" href="/">Retour au catalogue</a></div>`;
    return;
  }
  document.title = `${p.nom} — ÉCLAT`;
  const dispo = p.quantite_disponible;
  const peutAcheter = !u || u.role === 'client';

  const stock = dispo <= 0 ? '<span class="badge erreur">Rupture de stock</span>'
    : dispo <= 5 ? `<span class="badge attente">Plus que ${dispo} en stock</span>` : `<span class="badge ok">En stock</span>`;

  const achat = !peutAcheter ? '' : dispo <= 0
    ? '<button class="btn plein" disabled>Produit indisponible</button>'
    : `<div class="achat">
        <div class="quantite"><button type="button" id="moins" aria-label="Diminuer">−</button>
          <input id="qte" type="number" min="1" max="${Math.min(dispo, 99)}" value="1" aria-label="Quantité">
          <button type="button" id="plus" aria-label="Augmenter">+</button></div>
        <button class="btn" style="flex:1" id="ajouter">Ajouter au panier</button>
      </div>`;

  cible.innerHTML = `
    <div class="fil-ariane"><a href="/">Catalogue</a> / <a href="/?categorie=${p.categorie_id}">${UI.esc(p.categorie)}</a> / ${UI.esc(p.nom)}</div>
    <div class="fiche">
      <div class="visuel">${window.Visuels.produitVisuel(p)}</div>
      <div>
        <span class="marque">${UI.esc(p.marque || 'Sans marque')}</span>
        <h1>${UI.esc(p.nom)}</h1>
        <div class="prix">${UI.argent(p.prix)} <span class="petit discret" style="font-family:var(--sans)">taxes incluses</span></div>
        <p class="description">${UI.esc(p.description || 'Aucune description.')}</p>
        <dl class="caracteristiques">
          <dt>Catégorie</dt><dd>${UI.esc(p.categorie)}</dd>
          <dt>Marque</dt><dd>${UI.esc(p.marque || '—')}</dd>
          <dt>Quantité disponible</dt><dd>${dispo} ${stock}</dd>
        </dl>
        ${achat}
      </div>
    </div>`;

  const qte = document.getElementById('qte');
  if (qte) {
    const borne = () => { qte.value = Math.max(1, Math.min(Number(qte.value) || 1, Math.min(dispo, 99))); };
    document.getElementById('moins').addEventListener('click', () => { qte.value = Number(qte.value) - 1; borne(); });
    document.getElementById('plus').addEventListener('click', () => { qte.value = Number(qte.value) + 1; borne(); });
    qte.addEventListener('change', borne);
    document.getElementById('ajouter').addEventListener('click', (e) => {
      if (!u) { location.href = '/pages/connexion.html?retour=' + encodeURIComponent(location.pathname + location.search); return; }
      UI.enCours(e.currentTarget, async () => {
        try {
          await API.post('/api/panier/articles', { produit_id: p.id, quantite: Number(qte.value) });
          UI.toast('Produit ajouté au panier.', 'ok');
          UI.majCompteurPanier();
        } catch (err) { UI.toast(err.message, 'erreur'); }
      });
    });
  }
})();
