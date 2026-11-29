require('dotenv').config();

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'boutique_cosmetique',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z' // les dates sont toujours échangées en UTC
});

// Exécute fn(connexion) dans une transaction : validation si tout va bien, annulation en cas d'erreur.
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultat = await fn(conn);
    await conn.commit();
    return resultat;
  } catch (e) {
    try { await conn.rollback(); } catch (_) { /* ignoré */ }
    throw e;
  } finally {
    conn.release();
  }
}

module.exports = { pool, transaction };