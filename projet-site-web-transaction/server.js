require('dotenv').config();
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { ErreurMetier } = require('./lib/outils');
const stock = require('./lib/stock');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('JWT_SECRET manquant ou trop court. Renseignez-le dans le fichier .env (au moins 16 caractères).');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// En-têtes de sécurité de base
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// API
// Documentation Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'API ÉCLAT' }));
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/panier', require('./routes/panier'));
app.use('/api/gestion', require('./routes/gestion'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/produits'));
app.use('/api', require('./routes/commandes'));
app.use('/api', require('./routes/paiements'));
app.use('/api', (req, res) => res.status(404).json({ erreur: 'Ressource introuvable.' }));

// Front-end
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'pages', 'catalogue.html')));

// Gestion centralisée des erreurs
app.use((err, req, res, next) => {
  if (err instanceof ErreurMetier) return res.status(err.statut).json({ erreur: err.message });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'Requête JSON invalide.' });
  console.error(err);
  res.status(500).json({ erreur: 'Une erreur interne est survenue. Veuillez réessayer.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Boutique en ligne démarrée sur http://localhost:${port}`);
  // Libération périodique des quantités dont le délai de paiement est expiré
  setInterval(() => stock.libererExpirees().catch((e) => console.error(e.message)), 60 * 1000);
});
