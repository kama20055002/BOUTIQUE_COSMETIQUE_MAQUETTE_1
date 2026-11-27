// Crée (ou recrée) les tables et insère les données de démonstration.
// Usage : npm run db:init        ATTENTION : toutes les données existantes sont effacées.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const NOM_BASE = process.env.DB_NAME || 'boutique_cosmetique';
const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  charset: 'utf8mb4',
  timezone: 'Z',
  multipleStatements: true
};

const CATEGORIES = ['Soins du visage', 'Soins du corps', 'Produits capillaires', 'Maquillage', 'Parfums', 'Accessoires de beauté'];
const MARQUES = ['Maison Aurèle', 'Lumière Botanique', 'Atelier Nérée', 'Dermia Lab', 'Soléa', 'Oriel', 'Vérane'];

// Les images « rendu:type:couleur:mention » sont des rendus de produits dessinés par le site.
// Pour utiliser une vraie photo, remplacez la valeur par un chemin comme /images/ma-photo.jpg
// (fichier placé dans public/images/) ou par une adresse https://...
// [nom, description, prix, catégorie, marque, image, stock]
const PRODUITS = [
  ['Crème hydratante visage', 'Crème de jour à la texture souple, qui laisse la peau confortable et douce tout au long de la journée.', 25, 'Soins du visage', 'Maison Aurèle', 'rendu:pot:#e6d9c6:Crème hydratante', 40],
  ['Sérum éclat visage', 'Sérum léger à appliquer matin et soir avant la crème pour un teint lumineux.', 35, 'Soins du visage', 'Dermia Lab', 'rendu:serum:#c58a4e:Sérum éclat', 30],
  ['Nettoyant doux visage', 'Gel nettoyant moussant, formulé pour retirer le maquillage et les impuretés sans dessécher.', 19, 'Soins du visage', 'Lumière Botanique', 'rendu:tube:#cfd9cc:Nettoyant doux', 50],
  ['Masque purifiant à l\'argile', 'Masque à l\'argile blanche à utiliser une à deux fois par semaine pour une peau nette.', 28, 'Soins du visage', 'Atelier Nérée', 'rendu:pot:#b9b2a4:Masque argile', 18],
  ['Lotion hydratante corps', 'Lotion fluide à absorption rapide pour une peau souple après la douche.', 22, 'Soins du corps', 'Lumière Botanique', 'rendu:pompe:#d5dfdb:Lotion corps', 35],
  ['Huile sèche nourrissante', 'Huile légère non grasse pour le corps et les cheveux, à la senteur discrète.', 32, 'Soins du corps', 'Atelier Nérée', 'rendu:serum:#d8a75c:Huile sèche', 20],
  ['Beurre corporel au karité', 'Beurre riche et fondant pour les peaux sèches, parfumé légèrement à la vanille.', 27, 'Soins du corps', 'Maison Aurèle', 'rendu:pot:#eee3d0:Beurre karité', 25],
  ['Gommage corps au sel marin', 'Gommage exfoliant au sel marin pour rendre la peau lisse.', 24, 'Soins du corps', 'Soléa', 'rendu:pot:#c9d4d3:Gommage corps', 0],
  ['Shampoing fortifiant', 'Shampoing quotidien qui nettoie en douceur et apporte du corps aux cheveux.', 18, 'Produits capillaires', 'Vérane', 'rendu:bouteille:#d6c8b3:Shampoing', 60],
  ['Après-shampoing réparateur', 'Après-shampoing qui démêle et adoucit les longueurs.', 20, 'Produits capillaires', 'Vérane', 'rendu:bouteille:#c4b49d:Après-shampoing', 45],
  ['Masque capillaire nourrissant', 'Soin intensif à laisser poser quelques minutes pour des cheveux souples et brillants.', 29, 'Produits capillaires', 'Atelier Nérée', 'rendu:pot:#4b413a:Masque capillaire', 15],
  ['Sérum capillaire brillance', 'Sérum sans rinçage qui discipline les pointes et ajoute de l\'éclat.', 26, 'Produits capillaires', 'Dermia Lab', 'rendu:serum:#cdb08a:Sérum capillaire', 22],
  ['Fond de teint fluide', 'Fond de teint à couvrance modulable et fini naturel.', 38, 'Maquillage', 'Oriel', 'rendu:pompe:#d8b697:Fond de teint', 28],
  ['Rouge à lèvres satiné', 'Rouge à lèvres confortable au fini satiné, teinte rouge profond.', 30, 'Maquillage', 'Oriel', 'rendu:rouge:#9d2f3f:Rouge satiné', 33],
  ['Mascara volume', 'Mascara noir intense qui épaissit et sépare les cils.', 27, 'Maquillage', 'Oriel', 'rendu:mascara:#1f1d1a:Mascara', 40],
  ['Vernis à ongles', 'Vernis à séchage rapide, teinte bordeaux profond.', 16, 'Maquillage', 'Soléa', 'rendu:vernis:#7f2b38:Vernis', 3],
  ['Poudre compacte matifiante', 'Poudre compacte fine pour fixer le maquillage et réduire les brillances.', 32, 'Maquillage', 'Oriel', 'rendu:poudrier:#c7a688:Poudre compacte', 21],
  ['Eau de parfum Nuit Ambrée', 'Parfum aux notes ambrées et boisées, pour la soirée.', 95, 'Parfums', 'Maison Aurèle', 'rendu:parfum:#b07a3c:Nuit Ambrée', 14],
  ['Eau de parfum Jardin Blanc', 'Parfum floral aux notes de jasmin et de musc blanc.', 88, 'Parfums', 'Lumière Botanique', 'rendu:parfum:#e6dec4:Jardin Blanc', 12],
  ['Eau de toilette Brise Marine', 'Eau de toilette fraîche aux notes marines et d\'agrumes.', 64, 'Parfums', 'Soléa', 'rendu:parfum:#9cc0c9:Brise Marine', 20],
  ['Pinceau fond de teint', 'Pinceau à poils synthétiques denses pour appliquer le fond de teint sans traces.', 21, 'Accessoires de beauté', 'Oriel', 'rendu:pinceau:#2b2623:Pinceau fond de teint', 50],
  ['Éponge de maquillage', 'Éponge biseautée à utiliser humide pour un fini uniforme.', 12, 'Accessoires de beauté', 'Oriel', 'rendu:eponge:#e8b3a8:Éponge', 70],
  ['Brosse à cheveux en bois', 'Brosse à picots souples et manche en bois pour démêler en douceur.', 34, 'Accessoires de beauté', 'Vérane', 'rendu:brosse:#8a6a49:Brosse', 18],
  ['Pinceau poudre', 'Grand pinceau très doux pour appliquer la poudre libre ou compacte.', 24, 'Accessoires de beauté', null, 'rendu:pinceau:#b08968:Pinceau poudre', 30]
];

function detail(e) {
  const interne = e && e.errors && e.errors[0];
  return [e && e.code, e && e.message, interne && interne.code].filter(Boolean).join(' – ') || String(e);
}
function connexionImpossible(e) {
  const codes = [e && e.code, ...((e && e.errors) || []).map((x) => x.code)];
  return codes.some((c) => ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(c));
}
function expliquer(e) {
  console.error('\nImpossible de se connecter à MySQL (' + config.host + ':' + config.port + ').');
  console.error('Détail : ' + detail(e));
  console.error('Vérifiez que : 1) le service MySQL est démarré ; 2) DB_HOST, DB_PORT, DB_USER et DB_PASSWORD du fichier .env sont corrects.');
  console.error('Astuce Windows : essayez DB_HOST=127.0.0.1 dans le fichier .env.');
}

async function main() {
  try {
    const c0 = await mysql.createConnection(config);
    await c0.query(`CREATE DATABASE IF NOT EXISTS \`${NOM_BASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await c0.end();
  } catch (e) {
    if (connexionImpossible(e)) { expliquer(e); process.exit(1); }
    console.warn('Création de la base ignorée (elle existe peut-être déjà) :', detail(e));
  }

  const c = await mysql.createConnection({ ...config, database: NOM_BASE });
  // Supprime toutes les anciennes tables de cette base (essais précédents) : elles peuvent bloquer
  // la création du nouveau schéma avec une erreur de clé étrangère (errno 150).
  const [anciennes] = await c.query(
    "SELECT table_name AS nom FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'"
  );
  if (anciennes.length) {
    console.log('Suppression des anciennes tables : ' + anciennes.map((t) => t.nom).join(', '));
    await c.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const t of anciennes) await c.query('DROP TABLE IF EXISTS `' + String(t.nom).replace(/`/g, '``') + '`');
    await c.query('SET FOREIGN_KEY_CHECKS = 1');
  }
  console.log('Création des tables…');
  await c.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

  const maintenant = new Date();
  console.log('Insertion des données de démonstration…');
  await c.query('INSERT INTO roles (id, nom) VALUES (1, ?), (2, ?), (3, ?)', ['client', 'gestionnaire', 'administrateur']);

  const comptes = [
    ['Administrateur', 'Boutique', 'admin@boutique.test', 'Admin123!', 'administrateur'],
    ['Gestionnaire', 'Boutique', 'gestionnaire@boutique.test', 'Gestion123!', 'gestionnaire'],
    ['Tremblay', 'Camille', 'client@boutique.test', 'Client123!', 'client']
  ];
  for (const [nom, prenom, courriel, mdp, role] of comptes) {
    await c.query(
      'INSERT INTO utilisateurs (nom, prenom, courriel, mot_de_passe, role_id, actif, date_creation) VALUES (?, ?, ?, ?, (SELECT id FROM roles WHERE nom = ?), 1, ?)',
      [nom, prenom, courriel, await bcrypt.hash(mdp, 10), role, maintenant]
    );
  }

  for (const nom of CATEGORIES) await c.query('INSERT INTO categories_produit (nom) VALUES (?)', [nom]);
  for (const nom of MARQUES) await c.query('INSERT INTO marques (nom) VALUES (?)', [nom]);

  for (const [nom, description, prix, categorie, marque, image, stock] of PRODUITS) {
    await c.query(
      `INSERT INTO produits (nom, description, prix, image, quantite_stock, quantite_reservee, actif, categorie_id, marque_id, date_creation)
       VALUES (?, ?, ?, ?, ?, 0, 1, (SELECT id FROM categories_produit WHERE nom = ?),
               ${marque ? '(SELECT id FROM marques WHERE nom = ?)' : 'NULL'}, ?)`,
      marque ? [nom, description, prix, image, stock, categorie, marque, maintenant]
             : [nom, description, prix, image, stock, categorie, maintenant]
    );
  }
  await c.end();

  console.log('\nBase de données prête. Comptes de démonstration :');
  for (const [, , courriel, mdp, role] of comptes) console.log(`  ${role.padEnd(15)} ${courriel}  /  ${mdp}`);
}

main().catch((e) => {
  if (connexionImpossible(e)) expliquer(e);
  else console.error('Échec : ' + detail(e));
  process.exit(1);
});