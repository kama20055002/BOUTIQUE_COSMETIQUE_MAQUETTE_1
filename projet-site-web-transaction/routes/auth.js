const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db/connexion');
const { a, ErreurMetier, texte } = require('../lib/outils');
const { chargerUtilisateur } = require('../middleware/auth');

const router = express.Router();
const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function motDePasseValide(mdp) {
  return typeof mdp === 'string' && mdp.length >= 8 && mdp.length <= 100 && /[A-Za-z]/.test(mdp) && /\d/.test(mdp);
}

function poserCookie(res, id) {
  const token = jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000
  });
}

const publique = (u) => ({ id: u.id, nom: u.nom, prenom: u.prenom, courriel: u.courriel, role: u.role });

// Création d'un compte client
router.post('/inscription', a(async (req, res) => {
  const nom = texte(req.body.nom, 1, 80);
  const prenom = texte(req.body.prenom, 1, 80);
  const courriel = texte(req.body.courriel, 3, 150);
  const mdp = req.body.mot_de_passe;
  if (!nom || !prenom) throw new ErreurMetier('Le nom et le prénom sont obligatoires.');
  if (!courriel || !COURRIEL.test(courriel)) throw new ErreurMetier('Adresse courriel invalide.');
  if (!motDePasseValide(mdp)) throw new ErreurMetier('Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.');

  const [[existant]] = await pool.query('SELECT id FROM utilisateurs WHERE courriel = ?', [courriel.toLowerCase()]);
  if (existant) throw new ErreurMetier('Un compte existe déjà avec ce courriel.', 409);

  const hash = await bcrypt.hash(mdp, 10);
  const [r] = await pool.query(
    "INSERT INTO utilisateurs (nom, prenom, courriel, mot_de_passe, role_id, actif, date_creation) VALUES (?, ?, ?, ?, (SELECT id FROM roles WHERE nom = 'client'), 1, ?)",
    [nom, prenom, courriel.toLowerCase(), hash, new Date()]
  );
  poserCookie(res, r.insertId);
  res.status(201).json({ utilisateur: publique(await chargerUtilisateur(r.insertId)) });
}));

// Connexion
router.post('/connexion', a(async (req, res) => {
  const courriel = texte(req.body.courriel, 3, 150);
  const mdp = req.body.mot_de_passe;
  if (!courriel || typeof mdp !== 'string') throw new ErreurMetier('Courriel et mot de passe requis.');
  const [[u]] = await pool.query('SELECT id, mot_de_passe, actif FROM utilisateurs WHERE courriel = ?', [courriel.toLowerCase()]);
  const ok = u ? await bcrypt.compare(mdp, u.mot_de_passe) : false;
  if (!ok) throw new ErreurMetier('Courriel ou mot de passe incorrect.', 401);
  if (!u.actif) throw new ErreurMetier('Ce compte est désactivé.', 403);
  poserCookie(res, u.id);
  res.json({ utilisateur: publique(await chargerUtilisateur(u.id)) });
}));

router.post('/deconnexion', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

// Utilisateur courant (null si personne n'est connecté)
router.get('/moi', a(async (req, res) => {
  const token = req.cookies && req.cookies.token;
  if (!token) return res.json({ utilisateur: null });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const u = await chargerUtilisateur(payload.id);
    return res.json({ utilisateur: u && u.actif ? publique(u) : null });
  } catch (_) {
    return res.json({ utilisateur: null });
  }
}));

module.exports = router;
