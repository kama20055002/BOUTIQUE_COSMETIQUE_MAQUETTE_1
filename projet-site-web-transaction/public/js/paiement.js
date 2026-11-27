// Paiement simulé : aucune donnée bancaire n'est demandée. Le client choisit le résultat à simuler.
(async function () {
  await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');
  const id = UI.param('commande');
  let commande = null;
  let minuteur = null;

  const recapitulatif = (c) => `
    <aside class="recap">
      <h3>Commande n° ${c.id}</h3>
      ${c.articles.map((a) => `<div class="recap-ligne"><span>${UI.esc(a.nom)} × ${a.quantite}</span><span>${UI.argent(a.total_ligne)}</span></div>`).join('')}
      <div class="recap-ligne" style="margin-top:10px;border-top:1px solid var(--ligne);padding-top:12px"><span>Sous-total</span><span>${UI.argent(c.sous_total)}</span></div>
      <div class="recap-ligne"><span>Frais de livraison</span><span>${UI.argent(c.frais_livraison)}</span></div>
      <div class="recap-ligne total"><span>Total à payer</span><span>${UI.argent(c.montant_total)}</span></div>
      <p class="recap-note">Prix taxes incluses.<br>Livraison : ${UI.esc(c.livraison.adresse)}, ${UI.esc(c.livraison.ville)} ${UI.esc(c.livraison.code_postal)}</p>
    </aside>`;

  function page(contenuGauche) {
    cible.innerHTML = `<div class="deux-colonnes"><div>${contenuGauche}</div>${recapitulatif(commande)}</div>`;
  }

  function messageSimple(type, titre, texte, boutons) {
    clearInterval(minuteur);
    page(`<div class="paiement-cadre"><div class="alerte ${type}"><strong>${UI.esc(titre)}</strong><br>${UI.esc(texte)}</div><div class="actions">${boutons}</div></div>`);
  }

  function ecranExpire() {
    messageSimple('attention', 'Délai de paiement expiré',
      'Les quantités réservées ont été libérées. Vous pouvez relancer le paiement si les produits sont toujours disponibles.',
      '<a class="btn secondaire" href="/pages/commandes.html">Mes commandes</a><button class="btn" id="relancer">Relancer le paiement</button>');
    document.getElementById('relancer').addEventListener('click', demarrer);
  }

  function ecranRefuse() {
    messageSimple('erreur', 'Paiement refusé',
      'La commande n\'est pas confirmée et les quantités réservées ont été libérées.',
      '<button class="btn danger" id="annuler">Annuler la commande</button><button class="btn" id="relancer">Réessayer le paiement</button>');
    document.getElementById('relancer').addEventListener('click', demarrer);
    document.getElementById('annuler').addEventListener('click', async () => {
      if (!confirm('Annuler définitivement cette commande ?')) return;
      try { await API.post(`/api/commandes/${commande.id}/annuler`); location.href = '/pages/commandes.html'; }
      catch (e) { UI.toast(e.message, 'erreur'); }
    });
  }

  function ecranPaiement(paiement) {
    const fin = new Date(paiement.expire_le).getTime();
    page(`
      <div class="paiement-cadre">
        <span class="surtitre">Paiement par carte — simulation</span>
        <h2 style="margin:8px 0 22px">Montant à régler : ${UI.argent(paiement.montant)}</h2>
        <div class="carte-fictive" aria-hidden="true">
          <div class="puce"></div>
          <div class="numero">••••  ••••  ••••  ••••</div>
          <div class="bas"><span>Carte simulée</span><span>Aucune donnée réelle</span></div>
        </div>
        <div class="simulation">
          <strong>Environnement de simulation.</strong> Aucune donnée bancaire n'est saisie, transmise ni conservée.
          Choisissez simplement le résultat du paiement à simuler.
        </div>
        <p class="petit">Les quantités de votre commande sont réservées pendant <span class="minuteur" id="minuteur">--:--</span>.</p>
        <div class="actions-paiement">
          <button class="btn" id="accepter">Simuler un paiement accepté</button>
          <button class="btn secondaire" id="refuser">Simuler un paiement refusé</button>
        </div>
      </div>`);

    const el = document.getElementById('minuteur');
    clearInterval(minuteur);
    const tic = () => {
      const reste = Math.max(0, Math.floor((fin - Date.now()) / 1000));
      el.textContent = `${String(Math.floor(reste / 60)).padStart(2, '0')}:${String(reste % 60).padStart(2, '0')}`;
      if (reste <= 0) { clearInterval(minuteur); ecranExpire(); }
    };
    tic();
    minuteur = setInterval(tic, 1000);

    async function envoyer(resultat, bouton) {
      await UI.enCours(bouton, async () => {
        try {
          await API.post(`/api/paiements/${paiement.id}/resultat`, { resultat });
          if (resultat === 'accepte') location.href = '/pages/facture.html?id=' + commande.id;
          else ecranRefuse();
        } catch (e) {
          if (e.statut === 410) ecranExpire();
          else { UI.toast(e.message, 'erreur'); }
        }
      });
    }
    document.getElementById('accepter').addEventListener('click', (e) => envoyer('accepte', e.currentTarget));
    document.getElementById('refuser').addEventListener('click', (e) => envoyer('refuse', e.currentTarget));
  }

  async function demarrer() {
    try {
      const { paiement } = await API.post(`/api/commandes/${id}/paiement`);
      ecranPaiement(paiement);
    } catch (e) {
      messageSimple('erreur', 'Paiement impossible', e.message,
        '<a class="btn secondaire" href="/pages/panier.html">Retour au panier</a><a class="btn" href="/pages/commandes.html">Mes commandes</a>');
    }
  }

  try {
    commande = (await API.get('/api/commandes/' + encodeURIComponent(id))).commande;
  } catch (e) {
    cible.innerHTML = `<div class="vide"><h3>Commande introuvable</h3><a class="btn" href="/pages/commandes.html">Mes commandes</a></div>`;
    return;
  }
  if (commande.statut !== 'En attente de paiement') {
    const payee = commande.paiements.some((p) => p.statut === 'Accepté');
    messageSimple(payee ? 'ok' : 'info', payee ? 'Cette commande est déjà payée' : 'Cette commande n\'est plus en attente de paiement',
      `Statut actuel : ${commande.statut}.`,
      `<a class="btn secondaire" href="/pages/commandes.html">Mes commandes</a>${payee ? `<a class="btn" href="/pages/facture.html?id=${commande.id}">Voir la facture</a>` : ''}`);
    return;
  }
  demarrer();
})();
