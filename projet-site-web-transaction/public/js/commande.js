(async function () {
  const u = await UI.init({ role: 'client' });
  const cible = document.getElementById('contenu');
  let panier;
  try { panier = await API.get('/api/panier'); }
  catch (e) { cible.innerHTML = `<div class="alerte erreur">${UI.esc(e.message)}</div>`; return; }
  if (!panier.articles.length) { location.replace('/pages/panier.html'); return; }

  const total = panier.sous_total + panier.frais_livraison;
  const lignes = panier.articles.map((a) => `
    <div class="recap-ligne"><span>${UI.esc(a.nom)} × ${a.quantite}</span><span>${UI.argent(a.total_ligne)}</span></div>`).join('');

  cible.innerHTML = `
    <div class="deux-colonnes">
      <form class="carte" id="formulaire" novalidate>
        <h3>Où devons-nous livrer votre commande ?</h3>
        <div id="message"></div>
        <div class="champ"><label for="adresse">Adresse</label><input id="adresse" autocomplete="street-address" maxlength="200" required></div>
        <div class="grille-2">
          <div class="champ"><label for="ville">Ville</label><input id="ville" autocomplete="address-level2" maxlength="100" required></div>
          <div class="champ"><label for="province">Province / région</label><input id="province" autocomplete="address-level1" maxlength="100" required></div>
        </div>
        <div class="champ" style="max-width:240px"><label for="code-postal">Code postal</label><input id="code-postal" autocomplete="postal-code" maxlength="12" required></div>
        <button class="btn" type="submit">Valider et passer au paiement</button>
        <p class="recap-note" style="margin-top:14px">Votre commande sera créée avec le statut « En attente de paiement ». Aucune quantité n'est définitivement retirée du stock avant l'acceptation du paiement.</p>
      </form>
      <aside class="recap">
        <h3>Votre commande</h3>
        ${lignes}
        <div class="recap-ligne" style="margin-top:10px;border-top:1px solid var(--ligne);padding-top:12px"><span>Sous-total</span><span>${UI.argent(panier.sous_total)}</span></div>
        <div class="recap-ligne"><span>Frais de livraison</span><span>${UI.argent(panier.frais_livraison)}</span></div>
        <div class="recap-ligne total"><span>Total</span><span>${UI.argent(total)}</span></div>
        <p class="recap-note">Prix taxes incluses.</p>
      </aside>
    </div>`;

  document.getElementById('formulaire').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = document.getElementById('message');
    message.innerHTML = '';
    const corps = {
      adresse: document.getElementById('adresse').value, ville: document.getElementById('ville').value,
      province: document.getElementById('province').value, code_postal: document.getElementById('code-postal').value
    };
    await UI.enCours(e.target.querySelector('button[type=submit]'), async () => {
      try {
        const { commande } = await API.post('/api/commandes', corps);
        location.href = '/pages/paiement.html?commande=' + commande.id;
      } catch (err) {
        message.innerHTML = `<div class="alerte erreur">${UI.esc(err.message)}</div>`;
      }
    });
  });
})();
