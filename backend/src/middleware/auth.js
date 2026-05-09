// ============================================================
// FILE: backend/src/middleware/auth.js
// Tech Stack: Node.js + Express + jsonwebtoken
// PURPOSE: Middleware functions that verify JWT tokens.
// Attach to any route to make it "protected" (login required).
// ============================================================

const jwt = require('jsonwebtoken');
const db  = require('../db/connection');

// ── Standard user authentication ────────────────────────────
// Usage: router.get('/profile', authenticate, handler)
const authenticate = async (req, res, next) => {
  try {
    // 1. Extract token from Authorization header
    //    Header format: "Bearer eyJhbGciOiJ..."
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided. Please log in.' });
    }

    const token = authHeader.split(' ')[1];

    // 2. Verify the token signature and decode it
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Fetch the user from DB to ensure they still exist
    const [rows] = await db.execute(
      'SELECT id, username, wallet_address, email, role, is_flagged FROM users WHERE id = ?',
      [decoded.userId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'User not found. Token invalid.' });
    }

    const user = rows[0];

    if (user.is_flagged) {
      return res.status(403).json({ error: 'Account suspended. Contact support.' });
    }

    // 4. Attach user data to request object for downstream handlers
    req.user = user;
    next(); // proceed to the actual route handler

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session expired. Please log in again.' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    next(err);
  }
};

// ── Admin-only authentication ────────────────────────────────
// Usage: router.get('/admin/dashboard', authenticateAdmin, handler)
// Checks BOTH the token AND that the user has role = 'admin'
const authenticateAdmin = async (req, res, next) => {
  // First run standard auth
  await new Promise((resolve) => authenticate(req, res, resolve));

  // If auth failed, the response was already sent — just return
  if (res.headersSent) return;

  // Check admin role
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Admin access required.',
      hint:  'This endpoint is restricted to platform administrators.'
    });
  }

  next();
};

// ── Optional auth ────────────────────────────────────────────
// Tries to authenticate but DOESN'T fail if no token.
// Useful for public routes that show extra data when logged in.
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token   = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const [rows]  = await db.execute(
        'SELECT id, username, wallet_address, email, role FROM users WHERE id = ?',
        [decoded.userId]
      );
      if (rows.length > 0) req.user = rows[0];
    }
  } catch (_) {
    // Silently ignore — user is just not authenticated
  }
  next();
};

module.exports = { authenticate, authenticateAdmin, optionalAuth };
