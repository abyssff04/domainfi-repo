// ============================================================
// FILE: backend/src/routes/auth.js
// Tech Stack: Node.js + Express + JWT + bcrypt
// PURPOSE: Authentication — wallet-based and traditional login
// ============================================================

const express  = require('express');
const router   = express.Router();
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');
const db       = require('../db/connection');

// ── Generate JWT token ───────────────────────────────────────
function generateToken(userId, role) {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/wallet-login
// Web3 wallet login — user signs a message to prove ownership
// For MVP: we just trust the wallet address (add signature verification in production)
router.post('/wallet-login', async (req, res) => {
  try {
    const { wallet_address, signature, message } = req.body;

    if (!wallet_address) {
      return res.status(400).json({ error: 'Wallet address required.' });
    }

    // Normalize to lowercase
    const address = wallet_address.toLowerCase();

    // Find or create user
    let [rows] = await db.execute(
      'SELECT * FROM users WHERE wallet_address = ?',
      [address]
    );

    let user;
    if (rows.length === 0) {
      // First-time wallet connection — create account
      const username = `user_${address.slice(2, 8)}`; // use first 6 chars of address
      const [result] = await db.execute(
        'INSERT INTO users (wallet_address, username, role) VALUES (?, ?, ?)',
        [address, username, 'user']
      );
      const [newUser] = await db.execute('SELECT * FROM users WHERE id = ?', [result.insertId]);
      user = newUser[0];
    } else {
      user = rows[0];
    }

    if (user.is_flagged) {
      return res.status(403).json({ error: 'Account suspended.' });
    }

    const token = generateToken(user.id, user.role);

    res.json({
      success: true,
      token,
      user: {
        id:             user.id,
        username:       user.username,
        wallet_address: user.wallet_address,
        email:          user.email,
        role:           user.role,
        avatar_url:     user.avatar_url
      }
    });

  } catch (err) {
    console.error('Wallet login error:', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// POST /api/auth/admin-login (email + password for admin panel)
router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required.' });
    }

    const [rows] = await db.execute(
      'SELECT * FROM users WHERE email = ? AND role = "admin"',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const admin = rows[0];

    // For first-time setup: if no password set, allow login and prompt to set one
    if (admin.password_hash) {
      const valid = await bcrypt.compare(password, admin.password_hash);
      if (!valid) return res.status(401).json({ error: 'Invalid credentials.' });
    } else {
      // First time — check against env ADMIN_SETUP_PASSWORD
      if (password !== process.env.ADMIN_SETUP_PASSWORD) {
        return res.status(401).json({ error: 'Invalid setup password. Check your .env file.' });
      }
    }

    const token = generateToken(admin.id, 'admin');

    res.json({
      success: true,
      token,
      user: {
        id:       admin.id,
        username: admin.username,
        email:    admin.email,
        role:     'admin'
      }
    });

  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// GET /api/auth/me (verify token and return current user)
router.get('/me', require('../middleware/auth').authenticate, (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = router;


// ============================================================
// FILE: backend/src/routes/users.js (save as separate file)
// ============================================================
// Create file: /backend/src/routes/users.js with this content:
