(async function () {
  const u = await UI.init();
  const peutAcheter = !u || u.role === 'client';
  const params = new URLSearchParams(location.search);
  const etat = {
    q: params.get('q') || '', categorie: params.get('categorie') || '', marque: params.get('marque') || '',
    prix_min: params.get('prix_min') || '', prix_max: params.get('prix_max') || ''
  };
  let categories = [], marques = [];

  function synchroniserUrl() {
    const p = new URLSearchParams();
    Object.entries(etat).forEach(([k, v]) => { if (v) p.set(k, v); });
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  function dessinerFiltres() {
    document.getElementById('filtre-categories').innerHTML =
      `<li><button type="button" data-cat="" class="${etat.categorie ? '' : 'actif'}">Toutes les catégories</button></li>` +
      categories.map((c) => `<li><button type="button" data-cat="${c.id}" class="${String(c.id) === etat.categorie ? 'actif' : ''}">${UI.esc(c.nom)}</button></li>`).join('');
    document.getElementById('hero-categories').innerHTML =
      categories.map((c) => `<button type="button" class="pastille ${String(c.id) === etat.categorie ? 'actif' : ''}" data-cat="${c.id}">${UI.esc(c.nom)}</button>`).join('');
    const sel = document.getElementById('filtre-marque');
    sel.innerHTML = '<option value="">Toutes les marques</option>' +
      marques.map((m) => `<option value="${m.id}" ${String(m.id) === etat.marque ? 'selected' : ''}>${UI.esc(m.nom)}</option>`).join('');
    document.getElementById('prix-min').value = etat.prix_min;
    document.getElementById('prix-max').value = etat.prix_max;
  }

  function carte(p) {
    const rupture = p.quantite_disponible <= 0;
    const faible = !rupture && p.quantite_disponible <= 5;
    const etiquette = rupture ? '<span class="etiquette-stock">Rupture de stock</span>'
      : faible ? `<span class="etiquette-stock faible">Plus que ${p.quantite_disponible}</span>` : '';
    const bouton = !peutAcheter ? '' : rupture
      ? '<button class="btn secondaire plein" disabled>Indisponible</button>'
      : `<button class="btn secondaire plein" data-ajout="${p.id}">Ajouter au panier</button>`;
    return `<article class="produit-carte">
      <a href="/pages/produit.html?id=${p.id}" aria-label="${UI.esc(p.nom)}"><div class="visuel">${window.Visuels.produitVisuel(p)}${etiquette}</div></a>
      <div class="produit-info">
        <span class="marque">${UI.esc(p.marque || ' ')}</span>
        <a href="/pages/produit.html?id=${p.id}" class="produit-nom">${UI.esc(p.nom)}</a>
        <span class="prix">${UI.argent(p.prix)}</span>
        ${bouton}
      </div></article>`;
  }

  async function charger() {
    synchroniserUrl();
    const p = new URLSearchParams();
    Object.entries(etat).forEach(([k, v]) => { if (v) p.set(k, v); });
    const cible = document.getElementById('produits');
    try {
      const { produits } = await API.get('/api/produits?' + p, { silencieux: true });
      const cat = categories.find((c) => String(c.id) === etat.categorie);
      document.getElementById('titre-resultats').textContent =
        etat.q ? `Résultats pour « ${etat.q} »` : cat ? cat.nom : 'Tous les produits';
      document.getElementById('nombre-resultats').textContent = `${produits.length} produit${produits.length > 1 ? 's' : ''}`;
      cible.innerHTML = produits.length ? produits.map(carte).join('')
        : '<div class="vide" style="grid-column:1/-1"><h3>Aucun produit trouvé</h3><p>Modifiez votre recherche ou réinitialisez les filtres.</p></div>';
    } catch (e) {
      cible.innerHTML = `<div class="alerte erreur" style="grid-column:1/-1">${UI.esc(e.message)}</div>`;
    }
  }

  document.addEventListener('click', async (e) => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { etat.categorie = cat.dataset.cat; dessinerFiltres(); charger(); return; }
    const ajout = e.target.closest('[data-ajout]');
    if (ajout) {
      if (!u) { location.href = '/pages/connexion.html?retour=' + encodeURIComponent(location.pathname + location.search); return; }
      await UI.enCours(ajout, async () => {
        try {
          await API.post('/api/panier/articles', { produit_id: Number(ajout.dataset.ajout), quantite: 1 });
          UI.toast('Produit ajouté au panier.', 'ok');
          UI.majCompteurPanier();
        } catch (err) { UI.toast(err.message, 'erreur'); }
      });
    }
  });
  document.getElementById('filtre-marque').addEventListener('change', (e) => { etat.marque = e.target.value; charger(); });
  document.getElementById('filtre-prix').addEventListener('submit', (e) => {
    e.preventDefault();
    etat.prix_min = document.getElementById('prix-min').value;
    etat.prix_max = document.getElementById('prix-max').value;
    charger();
  });
  document.getElementById('reinitialiser').addEventListener('click', () => {
    Object.keys(etat).forEach((k) => { etat[k] = ''; });
    dessinerFiltres(); charger();
    const champ = document.querySelector('.recherche input'); if (champ) champ.value = '';
  });

  try {
    [{ categories }, { marques }] = await Promise.all([API.get('/api/categories'), API.get('/api/marques')]);
  } catch (_) { /* les filtres restent vides */ }
  dessinerFiltres();
  charger();
})();
