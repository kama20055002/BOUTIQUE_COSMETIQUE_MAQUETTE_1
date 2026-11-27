// Espace administrateur : statistiques, commandes, transactions, utilisateurs, catégories, marques.
(async function () {
  const moi = await UI.init({ role: 'administrateur' });
  const cible = document.getElementById('contenu');
  const modale = document.getElementById('modale');
  let onglet = 'statistiques';
  let filtres = { client_id: '', statut: '' };
  let soumission = null;
  const ROLES = ['client', 'gestionnaire', 'administrateur'];
  const STATUTS = ['En attente de paiement', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée'];

  // ---------- Statistiques ----------
  function barres(lignes, valeur, format) {
    const max = Math.max(1, ...lignes.map(valeur));
    return `<div class="barres">${lignes.map((l) => `<div class="ligne"><span class="nom" title="${UI.esc(l.libelle)}">${UI.esc(l.libelle)}</span>
      <div class="piste"><span style="width:${Math.round(valeur(l) / max * 100)}%"></span></div><span class="nb">${format(valeur(l))}</span></div>`).join('')}</div>`;
  }

  async function vueStatistiques() {
    const s = await API.get('/api/admin/statistiques');
    const nbCommandes = s.commandes_par_statut.reduce((t, x) => t + x.nombre, 0);
    cible.innerHTML = `
      <div class="kpis">
        <div class="kpi principal"><div class="etiq">Chiffre d'affaires</div><div class="valeur">${UI.argent(s.chiffre_affaires)}</div>
          <div class="detail">${UI.argent(s.revenus_bruts)} encaissés − ${UI.argent(s.remboursements)} remboursés</div></div>
        <div class="kpi"><div class="etiq">Commandes</div><div class="valeur">${nbCommandes}</div><div class="detail">tous statuts confondus</div></div>
        <div class="kpi"><div class="etiq">Paiements acceptés</div><div class="valeur">${s.nombre_paiements_acceptes}</div><div class="detail">${UI.argent(s.revenus_bruts)}</div></div>
        <div class="kpi"><div class="etiq">Remboursements</div><div class="valeur">${s.nombre_remboursements}</div><div class="detail">${UI.argent(s.remboursements)}</div></div>
      </div>
      <div class="grille-stats">
        <div class="carte"><h3>Commandes par statut</h3>${barres(s.commandes_par_statut.map((x) => ({ libelle: x.statut, n: x.nombre })), (l) => l.n, (v) => v)}</div>
        <div class="carte"><h3>Ventes par catégorie</h3>${s.ventes_par_categorie.length ? barres(s.ventes_par_categorie.map((x) => ({ libelle: x.nom, n: x.montant })), (l) => l.n, UI.argent) : '<p class="discret">Aucune vente.</p>'}</div>
      </div>
      <div class="grille-stats">
        <div class="carte"><h3>Produits les plus vendus</h3>${s.produits_plus_vendus.length ? barres(s.produits_plus_vendus.map((x) => ({ libelle: x.nom, n: x.quantite_vendue })), (l) => l.n, (v) => v + ' u.') : '<p class="discret">Aucune vente.</p>'}</div>
        <div class="carte"><h3>Produits en rupture de stock</h3>${s.ruptures.length ? `<ul style="margin:0;padding-left:18px">${s.ruptures.map((r) => `<li>${UI.esc(r.nom)}</li>`).join('')}</ul>` : '<p class="discret">Aucune rupture.</p>'}</div>
      </div>
      <p class="petit discret">Le chiffre d'affaires est calculé à partir des paiements acceptés, remboursements déduits. Les ventes par catégorie et les produits les plus vendus portent sur les commandes confirmées, en préparation, expédiées ou livrées.</p>`;
  }

  // ---------- Commandes ----------
  async function vueCommandes() {
    const { utilisateurs } = await API.get('/api/admin/utilisateurs');
    const q = new URLSearchParams();
    if (filtres.client_id) q.set('client_id', filtres.client_id);
    if (filtres.statut) q.set('statut', filtres.statut);
    const { commandes } = await API.get('/api/admin/commandes?' + q);
    cible.innerHTML = `
      <div class="barre-outils"><div class="filtres-ligne">
        <select id="f-client" aria-label="Filtrer par client"><option value="">Tous les clients</option>${utilisateurs.filter((u) => u.role === 'client').map((u) => `<option value="${u.id}" ${String(u.id) === filtres.client_id ? 'selected' : ''}>${UI.esc(u.prenom)} ${UI.esc(u.nom)}</option>`).join('')}</select>
        <select id="f-statut" aria-label="Filtrer par statut"><option value="">Tous les statuts</option>${STATUTS.map((s) => `<option ${s === filtres.statut ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <span class="discret petit">${commandes.length} commande${commandes.length > 1 ? 's' : ''}</span></div>
      ${commandes.length ? `<div class="defile"><table class="tableau"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Articles</th><th class="num">Total</th><th>Paiement</th><th>Statut</th></tr></thead><tbody>
      ${commandes.map((c) => `<tr><td>${c.id}</td><td>${UI.date(c.date_commande)}</td><td>${UI.esc(c.client.prenom)} ${UI.esc(c.client.nom)}<br><span class="petit discret">${UI.esc(c.client.courriel)}</span></td>
        <td class="petit">${c.articles.map((a) => `${UI.esc(a.nom)} × ${a.quantite}`).join('<br>')}</td>
        <td class="num">${UI.argent(c.montant_total)}</td>
        <td>${c.paiements.length ? UI.badge(c.paiements[c.paiements.length - 1].statut) : '—'}${c.remboursement ? '<br>' + UI.badge('Remboursé') : ''}</td><td>${UI.badge(c.statut)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="vide"><h3>Aucune commande</h3></div>'}`;
    document.getElementById('f-client').addEventListener('change', (e) => { filtres.client_id = e.target.value; vueCommandes(); });
    document.getElementById('f-statut').addEventListener('change', (e) => { filtres.statut = e.target.value; vueCommandes(); });
  }

  // ---------- Transactions ----------
  async function vueTransactions() {
    const { transactions } = await API.get('/api/admin/transactions');
    cible.innerHTML = transactions.length ? `<div class="defile"><table class="tableau"><thead><tr><th>Date</th><th>Type</th><th>Commande</th><th>Client</th><th>Mode</th><th class="num">Montant</th><th>Statut</th><th>Détail</th></tr></thead><tbody>
      ${transactions.map((t) => `<tr><td>${UI.date(t.date)}</td><td>${t.type}</td><td>n° ${t.commande_id}</td><td>${UI.esc(t.client)}</td><td>${UI.esc(t.mode)}</td>
        <td class="num">${UI.argent(t.type === 'Remboursement' ? -t.montant : t.montant)}</td><td>${UI.badge(t.statut)}</td><td class="petit discret">${UI.esc(t.motif || '')}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="vide"><h3>Aucune transaction</h3></div>';
  }

  // ---------- Fenêtre modale générique ----------
  function ouvrir(titre, champs, surSoumission) {
    document.getElementById('titre-modale').textContent = titre;
    document.getElementById('champs-modale').innerHTML = champs;
    document.getElementById('erreur-modale').innerHTML = '';
    soumission = surSoumission;
    modale.showModal();
  }
  document.getElementById('fermer-modale').addEventListener('click', () => modale.close());
  document.getElementById('annuler-modale').addEventListener('click', () => modale.close());
  document.getElementById('formulaire-modale').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await soumission(); modale.close(); afficher(); }
    catch (err) { document.getElementById('erreur-modale').innerHTML = `<div class="alerte erreur">${UI.esc(err.message)}</div>`; }
  });

  // ---------- Utilisateurs ----------
  async function vueUtilisateurs() {
    const { utilisateurs } = await API.get('/api/admin/utilisateurs');
    cible.innerHTML = `
      <div class="barre-outils"><span class="discret petit">${utilisateurs.length} utilisateur${utilisateurs.length > 1 ? 's' : ''}</span><button class="btn" id="nouvel-utilisateur">Ajouter un membre du personnel</button></div>
      <div class="defile"><table class="tableau"><thead><tr><th>Nom</th><th>Courriel</th><th>Rôle</th><th>Compte</th><th></th></tr></thead><tbody>
      ${utilisateurs.map((u) => `<tr><td>${UI.esc(u.prenom)} ${UI.esc(u.nom)}</td><td>${UI.esc(u.courriel)}</td>
        <td><select data-role="${u.id}" style="width:auto" ${u.id === moi.id ? 'disabled' : ''} aria-label="Rôle de ${UI.esc(u.prenom)} ${UI.esc(u.nom)}">${ROLES.map((r) => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td>${u.actif ? '<span class="badge ok">Actif</span>' : '<span class="badge neutre">Désactivé</span>'}</td>
        <td><div class="actions">${u.id === moi.id ? '<span class="petit discret">Vous</span>' : `<button class="btn secondaire petit" data-actif="${u.id}" data-valeur="${u.actif ? 0 : 1}">${u.actif ? 'Désactiver' : 'Réactiver'}</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;
    document.getElementById('nouvel-utilisateur').addEventListener('click', () => ouvrir('Nouveau membre du personnel', `
      <div class="grille-2"><div class="champ"><label for="m-prenom">Prénom</label><input id="m-prenom" required></div><div class="champ"><label for="m-nom">Nom</label><input id="m-nom" required></div></div>
      <div class="champ"><label for="m-courriel">Courriel</label><input id="m-courriel" type="email" required></div>
      <div class="grille-2"><div class="champ"><label for="m-mdp">Mot de passe</label><input id="m-mdp" type="password" autocomplete="new-password" required></div>
      <div class="champ"><label for="m-role">Rôle</label><select id="m-role">${ROLES.map((r) => `<option ${r === 'gestionnaire' ? 'selected' : ''}>${r}</option>`).join('')}</select></div></div>`,
      () => API.post('/api/admin/utilisateurs', {
        prenom: document.getElementById('m-prenom').value, nom: document.getElementById('m-nom').value,
        courriel: document.getElementById('m-courriel').value, mot_de_passe: document.getElementById('m-mdp').value,
        role: document.getElementById('m-role').value
      })));
  }

  // ---------- Catégories et marques ----------
  async function vueListe(chemin, singulier, titreAjout) {
    const donnees = (await API.get('/api/admin/' + chemin))[chemin];
    cible.innerHTML = `
      <div class="barre-outils"><span class="discret petit">${donnees.length} élément${donnees.length > 1 ? 's' : ''}</span><button class="btn" id="ajouter-element">${titreAjout}</button></div>
      <div class="defile"><table class="tableau"><thead><tr><th>Nom</th><th class="num">Produits associés</th><th></th></tr></thead><tbody>
      ${donnees.map((d) => `<tr><td>${UI.esc(d.nom)}</td><td class="num">${d.nombre_produits}</td>
        <td><div class="actions"><button class="btn secondaire petit" data-edit="${d.id}" data-nom="${UI.esc(d.nom)}">Modifier</button>
        <button class="btn danger petit" data-suppr="${d.id}">Supprimer</button></div></td></tr>`).join('')}</tbody></table></div>`;
    const champ = (v) => `<div class="champ"><label for="e-nom">Nom</label><input id="e-nom" maxlength="80" value="${UI.esc(v || '')}" required></div>`;
    document.getElementById('ajouter-element').addEventListener('click', () =>
      ouvrir(titreAjout, champ(''), () => API.post('/api/admin/' + chemin, { nom: document.getElementById('e-nom').value })));
    cible.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () =>
      ouvrir('Modifier — ' + singulier, champ(b.dataset.nom), () => API.put(`/api/admin/${chemin}/${b.dataset.edit}`, { nom: document.getElementById('e-nom').value }))));
    cible.querySelectorAll('[data-suppr]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Supprimer cet élément ?')) return;
      try { await API.del(`/api/admin/${chemin}/${b.dataset.suppr}`); UI.toast('Élément supprimé.', 'ok'); afficher(); }
      catch (err) { UI.toast(err.message, 'erreur'); }
    }));
  }

  cible.addEventListener('change', async (e) => {
    const s = e.target.closest('[data-role]');
    if (!s) return;
    try { await API.patch('/api/admin/utilisateurs/' + s.dataset.role, { role: s.value }); UI.toast('Rôle mis à jour.', 'ok'); }
    catch (err) { UI.toast(err.message, 'erreur'); afficher(); }
  });
  cible.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-actif]');
    if (!b) return;
    try { await API.patch('/api/admin/utilisateurs/' + b.dataset.actif, { actif: b.dataset.valeur === '1' }); afficher(); }
    catch (err) { UI.toast(err.message, 'erreur'); }
  });

  async function afficher() {
    try {
      if (onglet === 'statistiques') await vueStatistiques();
      else if (onglet === 'commandes') await vueCommandes();
      else if (onglet === 'transactions') await vueTransactions();
      else if (onglet === 'utilisateurs') await vueUtilisateurs();
      else if (onglet === 'categories') await vueListe('categories', 'catégorie', 'Ajouter une catégorie');
      else await vueListe('marques', 'marque', 'Ajouter une marque');
    } catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; }
  }

  document.getElementById('onglets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-onglet]');
    if (!b) return;
    onglet = b.dataset.onglet;
    document.querySelectorAll('#onglets button').forEach((x) => x.classList.toggle('actif', x === b));
    afficher();
  });
  afficher();
})();
