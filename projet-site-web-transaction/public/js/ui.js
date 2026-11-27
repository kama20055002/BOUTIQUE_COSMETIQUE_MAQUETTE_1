// Éléments communs : en-tête, pied de page, notifications, formatage.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatArgent = new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' });
  const argent = (n) => formatArgent.format(Number(n) || 0).replace(/ /g, ' ');
  const date = (d) => d ? new Date(d).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const dateCourte = (d) => d ? new Date(d).toLocaleDateString('fr-CA', { dateStyle: 'long' }) : '—';
  const param = (nom) => new URLSearchParams(location.search).get(nom);

  const IC = {
    recherche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    sac: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>',
    boite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>',
    carte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 10h18"/></svg>',
    sortie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/></svg>'
  };

  function accueil(role) {
    if (role === 'gestionnaire') return '/pages/gestion.html';
    if (role === 'administrateur') return '/pages/admin.html';
    return '/';
  }

  function badge(statut) {
    const classes = {
      'En attente de paiement': 'attente', 'En attente': 'attente', 'Confirmée': 'ok', 'En préparation': 'neutre',
      'Expédiée': 'neutre', 'Livrée': 'ok', 'Annulée': 'erreur', 'Accepté': 'ok', 'Refusé': 'erreur', 'Remboursé': 'neutre'
    };
    return `<span class="badge ${classes[statut] || 'neutre'}">${esc(statut)}</span>`;
  }

  function toast(message, type) {
    let c = document.querySelector('.toasts');
    if (!c) { c = document.createElement('div'); c.className = 'toasts'; c.setAttribute('role', 'status'); document.body.appendChild(c); }
    const t = document.createElement('div');
    t.className = 'toast' + (type ? ' ' + type : '');
    t.textContent = message;
    c.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }

  function visuel(p, classe = 'visuel') {
    return `<div class="${classe}">${window.Visuels.produitVisuel(p)}</div>`;
  }

  async function majCompteurPanier() {
    const el = document.getElementById('compteur-panier');
    if (!el) return;
    try {
      const p = await API.get('/api/panier', { silencieux: true });
      el.textContent = p.nombre_articles;
      el.classList.toggle('cache', p.nombre_articles === 0);
    } catch (_) { el.classList.add('cache'); }
  }

  function dessinerEntete(u) {
    let liens = '';
    if (!u) {
      liens = `<a href="/pages/connexion.html">${IC.user}<span class="texte-nav">Connexion</span></a>
               <a href="/pages/inscription.html" class="texte-nav">Créer un compte</a>`;
    } else if (u.role === 'client') {
      liens = `<a href="/pages/commandes.html">${IC.boite}<span class="texte-nav">Mes commandes</span></a>
               <a href="/pages/paiements.html">${IC.carte}<span class="texte-nav">Mes paiements</span></a>
               <a href="/pages/panier.html" aria-label="Panier">${IC.sac}<span class="texte-nav">Panier</span><span class="compteur cache" id="compteur-panier">0</span></a>
               <button class="lien" id="deconnexion" aria-label="Déconnexion">${IC.sortie}<span class="texte-nav">Déconnexion</span></button>`;
    } else {
      const lien = u.role === 'gestionnaire' ? '/pages/gestion.html' : '/pages/admin.html';
      const nom = u.role === 'gestionnaire' ? 'Gestion du magasin' : 'Administration';
      liens = `<a href="${lien}">${IC.user}<span class="texte-nav">${nom}</span></a>
               <button class="lien" id="deconnexion" aria-label="Déconnexion">${IC.sortie}<span class="texte-nav">Déconnexion</span></button>`;
    }
    const q = esc(param('q') || '');
    document.getElementById('entete').innerHTML = `
      <div class="bandeau">Prix affichés taxes incluses · Paiement sécurisé simulé</div>
      <header class="entete"><div class="conteneur">
        <a href="/" class="logo" aria-label="Éclat — accueil">ÉCLAT<small>Cosmétiques</small></a>
        <form class="recherche" action="/pages/catalogue.html" method="get" role="search">
          ${IC.recherche}<input type="search" name="q" value="${q}" placeholder="Rechercher un produit" aria-label="Rechercher un produit">
        </form>
        <nav class="nav">${liens}</nav>
      </div></header>`;
    const d = document.getElementById('deconnexion');
    if (d) d.addEventListener('click', async () => {
      try { await API.post('/api/auth/deconnexion'); } catch (_) { /* ignoré */ }
      location.href = '/';
    });
  }

  function dessinerPied() {
    document.getElementById('pied').innerHTML = `
      <footer class="pied"><div class="conteneur">
        <span class="logo">ÉCLAT</span>
        <span>Soins du visage · Soins du corps · Cheveux · Maquillage · Parfums · Accessoires</span>
        <span>Paiement simulé : aucune donnée bancaire n'est saisie ni conservée.</span>
      </div></footer>`;
  }

  // Initialise la page. options.role : rôle(s) exigé(s) (chaîne ou tableau).
  async function init(options = {}) {
    let u = null;
    try { u = (await API.get('/api/auth/moi', { silencieux: true })).utilisateur; } catch (_) { /* hors ligne */ }
    UI.utilisateur = u;
    if (options.role) {
      const roles = [].concat(options.role);
      if (!u) {
        location.replace('/pages/connexion.html?retour=' + encodeURIComponent(location.pathname + location.search));
        return new Promise(() => {});
      }
      if (!roles.includes(u.role)) {
        location.replace(accueil(u.role));
        return new Promise(() => {});
      }
    }
    dessinerEntete(u);
    dessinerPied();
    if (u && u.role === 'client') majCompteurPanier();
    return u;
  }

  // Désactive un bouton pendant une action asynchrone.
  async function enCours(bouton, fn) {
    if (bouton) bouton.disabled = true;
    try { return await fn(); } finally { if (bouton) bouton.disabled = false; }
  }

  window.UI = { init, esc, argent, date, dateCourte, param, badge, toast, visuel, majCompteurPanier, accueil, enCours, utilisateur: null };
})();
