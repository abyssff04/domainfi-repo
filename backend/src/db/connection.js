// ============================================================
// FILE: backend/src/db/connection.js
// Tech Stack: Node.js + mysql2
// PURPOSE: Creates and exports a MySQL connection pool.
// A "pool" keeps multiple connections alive so the server
// doesn't reconnect on every request — much faster.
// ============================================================

const mysql = require('mysql2/promise'); // mysql2 with Promise support
require('dotenv').config();

// Create a connection POOL (not a single connection).
// A pool automatically manages multiple connections.
const pool = mysql.createPool({
  host:               process.env.DB_HOST || 'localhost',
  port:               parseInt(process.env.DB_PORT) || 3306,
  user:               process.env.DB_USER || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME || 'domainfi',
  
  // Pool configuration
  waitForConnections:  true,        // queue requests when pool is full
  connectionLimit:     10,          // max 10 simultaneous DB connections
  queueLimit:          0,           // unlimited queued requests
  enableKeepAlive:     true,
  keepAliveInitialDelay: 0,
  
  // Automatically parse JSON columns from MySQL
  typeCast: function (field, next) {
    if (field.type === 'JSON') {
      return JSON.parse(field.string());
    }
    return next();
  }
});

// ── Test the connection when the module first loads ──────────
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL connected to database:', process.env.DB_NAME);
    connection.release(); // always release back to pool
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    console.error('👉 Check your .env file — DB_HOST, DB_USER, DB_PASSWORD, DB_NAME');
    // We don't exit here; let the server start and retry on queries
  }
})();

// ── Helper: run a query and return results ───────────────────
// Usage: const rows = await query('SELECT * FROM domains WHERE id = ?', [id])
pool.query = pool.execute; // alias for named usage

// ── Helper: get a transaction-safe connection ────────────────
// Usage:
//   const conn = await getTransactionConnection();
//   await conn.beginTransaction();
//   try { ... await conn.execute(...); await conn.commit(); }
//   catch(e) { await conn.rollback(); }
//   finally { conn.release(); }
pool.getTransactionConnection = () => pool.getConnection();

module.exports = pool;
