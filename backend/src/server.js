// ============================================================
// FILE: backend/src/server.js
// Tech Stack: Node.js + Express
// PURPOSE: Main entry point. Sets up middleware, mounts all
//          API routes, starts cron jobs, and listens on PORT.
// ============================================================

require('dotenv').config(); // Load .env variables FIRST

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');

// ── Import route modules ─────────────────────────────────────
const domainRoutes    = require('./routes/domains');
const aiRoutes        = require('./routes/ai');
const arbitrageRoutes = require('./routes/arbitrage');
const adminRoutes     = require('./routes/admin');
const userRoutes      = require('./routes/users');
const authRoutes      = require('./routes/auth');

// ── Import background services ───────────────────────────────
const { startSniperCron } = require('./services/domainSniper');

// ── Create Express App ───────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 5000;

// ============================================================
// MIDDLEWARE STACK
// (Every incoming request passes through these in order)
// ============================================================

// 1. Security headers (prevent XSS, clickjacking, etc.)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// 2. CORS — allows the Next.js frontend to call this backend
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,                        // allow cookies/auth headers
  methods:     ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-token']
}));

// 3. HTTP request logger (shows each request in terminal)
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// 4. Parse JSON request bodies (req.body)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 5. Global rate limiter — protects against abuse
const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max:      parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Too many requests. Please slow down.' }
});
app.use('/api/', globalLimiter);

// ============================================================
// ROUTES
// All routes are prefixed with /api/
// ============================================================

app.use('/api/auth',      authRoutes);       // POST /api/auth/login, /register
app.use('/api/domains',   domainRoutes);     // GET  /api/domains/search
app.use('/api/ai',        aiRoutes);         // POST /api/ai/generate
app.use('/api/arbitrage', arbitrageRoutes);  // POST /api/arbitrage/execute
app.use('/api/admin',     adminRoutes);      // GET  /api/admin/dashboard
app.use('/api/users',     userRoutes);       // GET  /api/users/profile

// ── Health check endpoint ────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:    'healthy',
    platform:  'DomainFI',
    version:   '1.0.0',
    timestamp: new Date().toISOString(),
    env:       process.env.NODE_ENV
  });
});

// ── 404 handler for unknown routes ──────────────────────────
app.use((req, res) => {
  res.status(404).json({
    error:   'Route not found',
    path:    req.originalUrl,
    hint:    'Check the API docs at /api/health'
  });
});

// ── Global error handler (catches all unhandled errors) ──────
app.use((err, req, res, next) => {
  console.error('❌ Unhandled Error:', err);
  res.status(err.status || 500).json({
    error:   err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════╗');
  console.log('║   🌐 DomainFI Backend Running!       ║');
  console.log(`║   Port: ${PORT}                         ║`);
  console.log(`║   Mode: ${process.env.NODE_ENV}              ║`);
  console.log('║   API:  http://localhost:' + PORT + '/api   ║');
  console.log('╚══════════════════════════════════════╝');
  console.log('');

  // Start background cron jobs (domain sniper, cache cleanup, etc.)
  if (process.env.NODE_ENV !== 'test') {
    startSniperCron();
    console.log('⚡ Domain Sniper cron job started');
  }
});

module.exports = app; // exported for testing
