// Espace du gestionnaire : produits, stocks, commandes payées, ruptures.
(async function () {
  await UI.init({ role: 'gestionnaire' });
  const cible = document.getElementById('contenu');
  const modale = document.getElementById('modale-produit');
  let onglet = 'produits';
  let produits = [];
  let categories = [], marques = [];
  let recherche = '';
  let filtreStatut = '';
  let produitEdite = null;

  const miniature = (p) => `<div class="miniature" style="width:52px;height:52px">${window.Visuels.produitVisuel(p)}</div>`;

  async function majRuptures() {
    try {
      const { produits: r } = await API.get('/api/gestion/ruptures');
      document.getElementById('compteur-ruptures').textContent = r.length;
      return r;
    } catch (_) { return []; }
  }

  // ---------- Produits ----------
  function ligneStock(p) {
    return `<div style="display:flex;gap:6px;align-items:center">
      <input type="number" min="0" step="1" value="${p.quantite_stock}" data-stock-champ="${p.id}" style="width:84px;padding:7px 8px" aria-label="Stock de ${UI.esc(p.nom)}">
      <button class="btn secondaire petit" data-stock="${p.id}">OK</button></div>`;
  }

  function tableProduits(liste, avecActions = true) {
    if (!liste.length) return '<div class="vide"><h3>Aucun produit</h3></div>';
    return `<div class="defile"><table class="tableau"><thead><tr>
      <th>Produit</th><th>Catégorie</th><th class="num">Prix</th><th>Stock</th><th class="num">Réservé</th><th>Catalogue</th>${avecActions ? '<th></th>' : ''}</tr></thead><tbody>
      ${liste.map((p) => `<tr>
        <td><div class="ligne-produit">${miniature(p)}<div><span class="marque">${UI.esc(p.marque || '')}</span><div class="nom">${UI.esc(p.nom)}</div></div></div></td>
        <td>${UI.esc(p.categorie)}</td>
        <td class="num">${UI.argent(p.prix)}</td>
        <td>${ligneStock(p)}${p.quantite_stock === 0 ? '<span class="badge erreur" style="margin-top:6px">Rupture</span>' : p.quantite_stock <= 5 ? '<span class="badge attente" style="margin-top:6px">Stock faible</span>' : ''}</td>
        <td class="num">${p.quantite_reservee}</td>
        <td>${p.actif ? '<span class="badge ok">Affiché</span>' : '<span class="badge neutre">Retiré</span>'}</td>
        ${avecActions ? `<td><div class="actions"><button class="btn secondaire petit" data-modifier="${p.id}">Modifier</button>
          ${p.actif ? `<button class="btn danger petit" data-retirer="${p.id}">Retirer</button>` : `<button class="btn secondaire petit" data-reactiver="${p.id}">Réafficher</button>`}</div></td>` : ''}
      </tr>`).join('')}</tbody></table></div>`;
  }

  async function vueProduits() {
    ({ produits } = await API.get('/api/gestion/produits'));
    const filtres = produits.filter((p) => !recherche || (p.nom + ' ' + p.categorie + ' ' + (p.marque || '')).toLowerCase().includes(recherche.toLowerCase()));
    cible.innerHTML = `
      <div class="barre-outils">
        <div class="filtres-ligne"><input type="search" id="recherche-produit" placeholder="Rechercher un produit" value="${UI.esc(recherche)}" aria-label="Rechercher un produit"></div>
        <button class="btn" id="ajouter-produit">Ajouter un produit</button>
      </div>
      <p class="petit discret">« Retirer » masque un produit du catalogue sans effacer l'historique des commandes. La quantité réservée correspond aux paiements en cours.</p>
      <div id="table-produits">${tableProduits(filtres)}</div>`;
    const champ = document.getElementById('recherche-produit');
    champ.addEventListener('input', () => {
      recherche = champ.value;
      const f = produits.filter((p) => !recherche || (p.nom + ' ' + p.categorie + ' ' + (p.marque || '')).toLowerCase().includes(recherche.toLowerCase()));
      document.getElementById('table-produits').innerHTML = tableProduits(f);
    });
    document.getElementById('ajouter-produit').addEventListener('click', () => ouvrirModale(null));
  }

  // ---------- Commandes ----------
  const SUIVANT = { 'Confirmée': ['En préparation', 'Préparer la commande'], 'En préparation': ['Expédiée', 'Marquer comme expédiée'], 'Expédiée': ['Livrée', 'Marquer comme livrée'] };
  const STATUTS = ['En attente de paiement', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée'];

  function detailCommande(c) {
    return `<div style="display:grid;grid-template-columns:2fr 1fr;gap:24px">
      <div>${c.articles.map((a) => `<div class="recap-ligne"><span>${UI.esc(a.nom)} × ${a.quantite}</span><span>${UI.argent(a.total_ligne)}</span></div>`).join('')}
        <div class="recap-ligne"><span>Frais de livraison</span><span>${UI.argent(c.frais_livraison)}</span></div>
        <div class="recap-ligne total" style="font-size:1rem"><span>Total</span><span style="font-size:1.2rem">${UI.argent(c.montant_total)}</span></div></div>
      <div class="petit"><strong>Livraison</strong><br>${UI.esc(c.livraison.adresse)}<br>${UI.esc(c.livraison.ville)}, ${UI.esc(c.livraison.province)} ${UI.esc(c.livraison.code_postal)}
        ${c.livraison.date_expedition ? `<br>Expédiée le ${UI.dateCourte(c.livraison.date_expedition)}` : ''}
        ${c.remboursement ? `<br><br><strong>Remboursement simulé</strong><br>${UI.argent(c.remboursement.montant)}` : ''}</div></div>`;
  }

  async function vueCommandes() {
    const { commandes } = await API.get('/api/gestion/commandes' + (filtreStatut ? '?statut=' + encodeURIComponent(filtreStatut) : ''));
    cible.innerHTML = `
      <div class="barre-outils"><div class="filtres-ligne">
        <select id="filtre-statut" aria-label="Filtrer par statut"><option value="">Tous les statuts</option>${STATUTS.map((s) => `<option ${s === filtreStatut ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <span class="discret petit">${commandes.length} commande${commandes.length > 1 ? 's' : ''}</span></div>
      <p class="petit discret">Une commande doit être payée avant d'être préparée et expédiée.</p>
      ${commandes.length ? `<div class="defile"><table class="tableau"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th class="num">Total</th><th>Paiement</th><th>Statut</th><th></th></tr></thead><tbody>
      ${commandes.map((c) => {
        const paiement = c.paiements.length ? c.paiements[c.paiements.length - 1].statut : null;
        const suiv = SUIVANT[c.statut];
        return `<tr>
          <td>${c.id}</td><td>${UI.date(c.date_commande)}</td><td>${UI.esc(c.client.prenom)} ${UI.esc(c.client.nom)}</td>
          <td class="num">${UI.argent(c.montant_total)}</td><td>${paiement ? UI.badge(paiement) : '<span class="discret">—</span>'}</td><td>${UI.badge(c.statut)}</td>
          <td><div class="actions"><button class="btn secondaire petit" data-detail="${c.id}">Détails</button>
            ${suiv ? `<button class="btn petit" data-statut="${c.id}" data-nouveau="${suiv[0]}">${suiv[1]}</button>` : ''}</div></td></tr>
          <tr class="cache" data-ligne-detail="${c.id}"><td colspan="7" style="background:var(--ivoire)">${detailCommande(c)}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<div class="vide"><h3>Aucune commande</h3></div>'}`;
    document.getElementById('filtre-statut').addEventListener('change', (e) => { filtreStatut = e.target.value; vueCommandes(); });
  }

  // ---------- Ruptures ----------
  async function vueRuptures() {
    const r = await majRuptures();
    cible.innerHTML = r.length
      ? `<div class="alerte attention">${r.length} produit${r.length > 1 ? 's sont' : ' est'} en rupture de stock et ne peu${r.length > 1 ? 'vent' : 't'} pas être commandé${r.length > 1 ? 's' : ''}. Mettez à jour la quantité dès le réapprovisionnement.</div>${tableProduits(r, false)}`
      : '<div class="vide"><h3>Aucune rupture de stock</h3><p>Tous les produits affichés sont disponibles.</p></div>';
  }

  // ---------- Fenêtre produit ----------
  async function chargerListes() {
    [{ categories }, { marques }] = await Promise.all([API.get('/api/categories'), API.get('/api/marques')]);
    document.getElementById('p-categorie').innerHTML = categories.map((c) => `<option value="${c.id}">${UI.esc(c.nom)}</option>`).join('');
    document.getElementById('p-marque').innerHTML = '<option value="">Aucune marque</option>' + marques.map((m) => `<option value="${m.id}">${UI.esc(m.nom)}</option>`).join('');
  }

  function ouvrirModale(p) {
    produitEdite = p;
    document.getElementById('titre-modale').textContent = p ? 'Modifier le produit' : 'Ajouter un produit';
    document.getElementById('erreur-produit').innerHTML = '';
    document.getElementById('p-nom').value = p ? p.nom : '';
    document.getElementById('p-description').value = p ? p.description || '' : '';
    document.getElementById('p-prix').value = p ? p.prix : '';
    document.getElementById('p-stock').value = p ? p.quantite_stock : 0;
    document.getElementById('p-categorie').value = p ? p.categorie_id : (categories[0] ? categories[0].id : '');
    document.getElementById('p-marque').value = p && p.marque_id ? p.marque_id : '';
    document.getElementById('p-image').value = p ? p.image || '' : '';
    document.getElementById('p-actif').checked = p ? p.actif : true;
    modale.showModal();
  }

  document.getElementById('fermer-modale').addEventListener('click', () => modale.close());
  document.getElementById('annuler-modale').addEventListener('click', () => modale.close());
  document.getElementById('formulaire-produit').addEventListener('submit', async (e) => {
    e.preventDefault();
    const corps = {
      nom: document.getElementById('p-nom').value, description: document.getElementById('p-description').value,
      prix: document.getElementById('p-prix').value, quantite_stock: document.getElementById('p-stock').value,
      categorie_id: document.getElementById('p-categorie').value, marque_id: document.getElementById('p-marque').value || null,
      image: document.getElementById('p-image').value, actif: document.getElementById('p-actif').checked
    };
    try {
      if (produitEdite) await API.put('/api/gestion/produits/' + produitEdite.id, corps);
      else await API.post('/api/gestion/produits', corps);
      modale.close();
      UI.toast('Produit enregistré.', 'ok');
      afficher();
    } catch (err) {
      document.getElementById('erreur-produit').innerHTML = `<div class="alerte erreur">${UI.esc(err.message)}</div>`;
    }
  });

  // ---------- Actions ----------
  cible.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    try {
      if (t.dataset.modifier) ouvrirModale(produits.find((p) => p.id === Number(t.dataset.modifier)));
      else if (t.dataset.stock) {
        const champ = cible.querySelector(`[data-stock-champ="${t.dataset.stock}"]`);
        await API.patch(`/api/gestion/produits/${t.dataset.stock}/stock`, { quantite_stock: champ.value });
        UI.toast('Stock mis à jour.', 'ok'); afficher();
      } else if (t.dataset.retirer) {
        if (!confirm('Retirer ce produit du catalogue ?')) return;
        await API.del('/api/gestion/produits/' + t.dataset.retirer);
        UI.toast('Produit retiré du catalogue.', 'ok'); afficher();
      } else if (t.dataset.reactiver) {
        const p = produits.find((x) => x.id === Number(t.dataset.reactiver));
        await API.put('/api/gestion/produits/' + p.id, { ...p, actif: true });
        UI.toast('Produit réaffiché dans le catalogue.', 'ok'); afficher();
      } else if (t.dataset.detail) {
        cible.querySelector(`[data-ligne-detail="${t.dataset.detail}"]`).classList.toggle('cache');
      } else if (t.dataset.statut) {
        await API.patch(`/api/gestion/commandes/${t.dataset.statut}/statut`, { statut: t.dataset.nouveau });
        UI.toast('Statut de la commande mis à jour.', 'ok'); afficher();
      }
    } catch (err) { UI.toast(err.message, 'erreur'); }
  });

  async function afficher() {
    try {
      if (onglet === 'produits') await vueProduits();
      else if (onglet === 'commandes') await vueCommandes();
      else await vueRuptures();
      if (onglet !== 'ruptures') majRuptures();
    } catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; }
  }

  document.getElementById('onglets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-onglet]');
    if (!b) return;
    onglet = b.dataset.onglet;
    document.querySelectorAll('#onglets button').forEach((x) => x.classList.toggle('actif', x === b));
    afficher();
  });

  await chargerListes();
  afficher();
})();
