// Erreur « attendue » : un message clair pour l'utilisateur et un code HTTP.
class ErreurMetier extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

// Permet d'utiliser async/await dans les routes Express 4.
const a = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Les montants sont calculés en cents (entiers) pour éviter les erreurs d'arrondi.
const cents = (v) => Math.round(Number(v) * 100);
const dollars = (c) => Number((c / 100).toFixed(2));

// Retourne un entier valide dans [min, max], sinon null.
function entier(v, min = 1, max = 1000000) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

// Retourne un texte nettoyé de longueur [min, max], sinon null.
function texte(v, min, max) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (t.length < min || t.length > max) return null;
  return t;
}

const STATUTS_COMMANDE = ['En attente de paiement', 'Confirmée', 'En préparation', 'Expédiée', 'Livrée', 'Annulée'];

module.exports = { ErreurMetier, a, cents, dollars, entier, texte, STATUTS_COMMANDE };
