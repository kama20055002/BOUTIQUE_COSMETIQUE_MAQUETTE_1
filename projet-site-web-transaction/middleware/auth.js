const jwt = require('jsonwebtoken');
const { pool } = require('../db/connexion');
const { a } = require('../lib/outils');

// Charge l'utilisateur depuis la base : un compte désactivé ou un rôle modifié prend effet immédiatement.
async function chargerUtilisateur(id) {
  const [[u]] = await pool.query(
    `SELECT u.id, u.nom, u.prenom, u.courriel, u.actif, r.nom AS role
       FROM utilisateurs u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [id]
  );
  return u || null;
}

// Authentification obligatoire.
const authentifier = a(async (req, res, next) => {
  const token = req.cookies && req.cookies.token;
  if (!token) return res.status(401).json({ erreur: 'Authentification requise.' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_) {
    return res.status(401).json({ erreur: 'Session expirée. Veuillez vous reconnecter.' });
  }
  const u = await chargerUtilisateur(payload.id);
  if (!u || !u.actif) return res.status(401).json({ erreur: 'Compte inexistant ou désactivé.' });
  req.utilisateur = u;
  next();
});

// Contrôle d'accès selon les rôles (à placer après authentifier).
const exigerRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.utilisateur.role)) {
    return res.status(403).json({ erreur: 'Accès refusé : droits insuffisants.' });
  }
  next();
};

module.exports = { authentifier, exigerRole, chargerUtilisateur };
