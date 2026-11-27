// Tests des règles de gestion de l'énoncé.
// Prérequis : base initialisée (npm run db:init) et serveur démarré (npm start).
// Lancement : npm test        (adresse du serveur : variable BASE_URL, par défaut http://localhost:3000)
const test = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.BASE_URL || 'http://localhost:3000';

class Session {
  constructor() { this.cookie = ''; }
  async appel(methode, chemin, corps) {
    const r = await fetch(BASE + chemin, {
      method: methode,
      headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: corps === undefined ? undefined : JSON.stringify(corps)
    });
    const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    if (sc.length) this.cookie = sc.map((c) => c.split(';')[0]).join('; ');
    let json = null;
    try { json = await r.json(); } catch (_) { /* vide */ }
    return { statut: r.status, json };
  }
  get(c) { return this.appel('GET', c); }
  post(c, b) { return this.appel('POST', c, b === undefined ? {} : b); }
  patch(c, b) { return this.appel('PATCH', c, b); }
}

async function connecte(courriel, mdp) {
  const s = new Session();
  const r = await s.post('/api/auth/connexion', { courriel, mot_de_passe: mdp });
  assert.equal(r.statut, 200, `connexion ${courriel}`);
  return s;
}

const idProduit = async (s, nom) => {
  const r = await s.get('/api/produits?q=' + encodeURIComponent(nom));
  const p = r.json.produits.find((x) => x.nom === nom);
  assert.ok(p, `produit « ${nom} » introuvable`);
  return p;
};
const stockProduit = async (gest, nom) => {
  const r = await gest.get('/api/gestion/produits');
  return r.json.produits.find((x) => x.nom === nom);
};
const chiffreAffaires = async (admin) => (await admin.get('/api/admin/statistiques')).json.chiffre_affaires;

test('règles de gestion — achat, paiement, annulation, remboursement', async (t) => {
  const admin = await connecte('admin@boutique.test', 'Admin123!');
  const gest = await connecte('gestionnaire@boutique.test', 'Gestion123!');
  const client = new Session();
  const courriel = `test${Date.now()}@exemple.test`;
  let r = await client.post('/api/auth/inscription', { nom: 'Test', prenom: 'Client', courriel, mot_de_passe: 'Motdepasse1' });
  assert.equal(r.statut, 201);

  const creme = await idProduit(client, 'Crème hydratante visage');
  const serum = await idProduit(client, 'Sérum éclat visage');
  const shampoing = await idProduit(client, 'Shampoing fortifiant');
  const frais = Number((await client.get('/api/panier')).json.frais_livraison);

  await t.test('il faut être authentifié pour commander', async () => {
    const anonyme = new Session();
    assert.equal((await anonyme.post('/api/commandes', {})).statut, 401);
  });

  await t.test('un client ne peut pas accéder aux espaces gestionnaire et administrateur', async () => {
    assert.equal((await client.get('/api/admin/statistiques')).statut, 403);
    assert.equal((await client.get('/api/gestion/produits')).statut, 403);
  });

  await t.test('un produit en rupture ne peut pas être commandé', async () => {
    const rupture = (await gest.get('/api/gestion/ruptures')).json.produits[0];
    assert.ok(rupture, 'aucun produit en rupture dans les données de démonstration');
    assert.equal((await client.post('/api/panier/articles', { produit_id: rupture.id, quantite: 1 })).statut, 409);
  });

  await t.test('on ne peut pas commander plus que le stock disponible', async () => {
    const r2 = await client.post('/api/panier/articles', { produit_id: creme.id, quantite: 99 });
    assert.equal(r2.statut, 409);
  });

  await t.test('sous-total = somme des prix × quantités (exemple de l\'énoncé : 103 $)', async () => {
    await client.post('/api/panier/articles', { produit_id: creme.id, quantite: 2 });   // 2 × 25
    await client.post('/api/panier/articles', { produit_id: serum.id, quantite: 1 });   // 1 × 35
    const p = await client.post('/api/panier/articles', { produit_id: shampoing.id, quantite: 1 }); // 1 × 18
    assert.equal(p.json.sous_total, 103);
  });

  let commande;
  const avant = await stockProduit(gest, 'Crème hydratante visage');
  const caAvant = await chiffreAffaires(admin);

  await t.test('création de la commande : total = sous-total + frais, statut « En attente de paiement », stock inchangé', async () => {
    const adresse = { adresse: '123 rue Test', ville: 'Montréal', province: 'QC', code_postal: 'H2X 1Y4' };
    r = await client.post('/api/commandes', adresse);
    assert.equal(r.statut, 201);
    commande = r.json.commande;
    assert.equal(commande.statut, 'En attente de paiement');
    assert.equal(commande.sous_total, 103);
    assert.equal(commande.montant_total, Number((103 + frais).toFixed(2)));
    assert.equal((await stockProduit(gest, 'Crème hydratante visage')).quantite_stock, avant.quantite_stock);
    assert.equal((await client.get('/api/panier')).json.articles.length, 0, 'le panier doit être vidé');
  });

  await t.test('une commande non payée ne peut pas être préparée', async () => {
    assert.equal((await gest.patch(`/api/gestion/commandes/${commande.id}/statut`, { statut: 'En préparation' })).statut, 409);
  });

  let paiement;
  await t.test('démarrage du paiement : les quantités sont réservées', async () => {
    r = await client.post(`/api/commandes/${commande.id}/paiement`);
    assert.equal(r.statut, 201);
    paiement = r.json.paiement;
    const p = await stockProduit(gest, 'Crème hydratante visage');
    assert.equal(p.quantite_reservee, avant.quantite_reservee + 2);
    assert.equal(p.quantite_stock, avant.quantite_stock);
  });

  await t.test('paiement refusé : commande non confirmée, quantités libérées', async () => {
    r = await client.post(`/api/paiements/${paiement.id}/resultat`, { resultat: 'refuse' });
    assert.equal(r.statut, 200);
    assert.equal((await stockProduit(gest, 'Crème hydratante visage')).quantite_reservee, avant.quantite_reservee);
    const c = (await client.get('/api/commandes/' + commande.id)).json.commande;
    assert.equal(c.statut, 'En attente de paiement');
    assert.equal(c.paiements[0].statut, 'Refusé');
  });

  await t.test('paiement accepté : commande confirmée, stock définitivement déduit', async () => {
    paiement = (await client.post(`/api/commandes/${commande.id}/paiement`)).json.paiement;
    r = await client.post(`/api/paiements/${paiement.id}/resultat`, { resultat: 'accepte' });
    assert.equal(r.statut, 200);
    const p = await stockProduit(gest, 'Crème hydratante visage');
    assert.equal(p.quantite_stock, avant.quantite_stock - 2);
    assert.equal(p.quantite_reservee, avant.quantite_reservee);
    assert.equal((await client.get('/api/commandes/' + commande.id)).json.commande.statut, 'Confirmée');
  });

  await t.test('le chiffre d\'affaires augmente du montant payé', async () => {
    assert.equal(Number((await chiffreAffaires(admin) - caAvant).toFixed(2)), commande.montant_total);
  });

  await t.test('annulation avant expédition : stock rétabli, remboursement enregistré, chiffre d\'affaires corrigé', async () => {
    r = await client.post(`/api/commandes/${commande.id}/annuler`);
    assert.equal(r.statut, 200);
    assert.equal(r.json.commande.statut, 'Annulée');
    assert.equal(r.json.commande.remboursement.montant, commande.montant_total);
    assert.equal((await stockProduit(gest, 'Crème hydratante visage')).quantite_stock, avant.quantite_stock);
    assert.equal(Number((await chiffreAffaires(admin) - caAvant).toFixed(2)), 0);
  });

  await t.test('une commande expédiée ne peut plus être annulée', async () => {
    await client.post('/api/panier/articles', { produit_id: shampoing.id, quantite: 1 });
    const c2 = (await client.post('/api/commandes', { adresse: '1 rue Test', ville: 'Laval', province: 'QC', code_postal: 'H7N 1A1' })).json.commande;
    const p2 = (await client.post(`/api/commandes/${c2.id}/paiement`)).json.paiement;
    await client.post(`/api/paiements/${p2.id}/resultat`, { resultat: 'accepte' });
    assert.equal((await gest.patch(`/api/gestion/commandes/${c2.id}/statut`, { statut: 'En préparation' })).statut, 200);
    assert.equal((await gest.patch(`/api/gestion/commandes/${c2.id}/statut`, { statut: 'Expédiée' })).statut, 200);
    assert.equal((await client.post(`/api/commandes/${c2.id}/annuler`)).statut, 409);
  });
});
