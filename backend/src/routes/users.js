// ============================================================
// FILE: backend/src/routes/users.js
// Tech Stack: Node.js + Express
// PURPOSE: User profile management
// ============================================================

const express = require('express');
const router  = express.Router();
const { authenticate } = require('../middleware/auth');
const db = require('../db/connection');

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT u.*,
              (SELECT COUNT(*) FROM domain_transactions WHERE user_id = u.id AND tx_type = 'purchase') as domains_bought,
              (SELECT COUNT(*) FROM domain_transactions WHERE user_id = u.id AND tx_type = 'sale') as domains_sold,
              (SELECT COUNT(*) FROM watchlist WHERE user_id = u.id) as watchlist_count
       FROM users u WHERE u.id = ?`,
      [req.user.id]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'User not found.' });

    const user = rows[0];
    delete user.password_hash; // never expose password

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

// PUT /api/users/profile
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { username, email, bio, avatar_url } = req.body;

    await db.execute(
      'UPDATE users SET username = COALESCE(?, username), email = COALESCE(?, email), bio = COALESCE(?, bio), avatar_url = COALESCE(?, avatar_url), updated_at = NOW() WHERE id = ?',
      [username || null, email || null, bio || null, avatar_url || null, req.user.id]
    );

    const [updated] = await db.execute('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const user = updated[0];
    delete user.password_hash;

    res.json({ success: true, user, message: 'Profile updated.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Username or email already taken.' });
    }
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// GET /api/users/transactions
router.get('/transactions', authenticate, async (req, res) => {
  try {
    const [transactions] = await db.execute(
      `SELECT dt.*, d.full_domain, d.tld, d.provider
       FROM domain_transactions dt
       LEFT JOIN domains d ON dt.domain_id = d.id
       WHERE dt.user_id = ?
       ORDER BY dt.created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ success: true, transactions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transactions.' });
  }
});

// GET /api/users/watchlist
router.get('/watchlist', authenticate, async (req, res) => {
  try {
    const [items] = await db.execute(
      'SELECT * FROM watchlist WHERE user_id = ? ORDER BY added_at DESC',
      [req.user.id]
    );
    res.json({ success: true, watchlist: items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch watchlist.' });
  }
});

// POST /api/users/watchlist
router.post('/watchlist', authenticate, async (req, res) => {
  try {
    const { domain_name, notes, notify_on_sale, notify_on_price_drop } = req.body;
    if (!domain_name) return res.status(400).json({ error: 'Domain name required.' });

    await db.execute(
      'INSERT INTO watchlist (user_id, domain_name, notes, notify_on_sale, notify_on_price_drop) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, domain_name, notes || null, notify_on_sale !== false ? 1 : 0, notify_on_price_drop !== false ? 1 : 0]
    );

    res.json({ success: true, message: `${domain_name} added to watchlist.` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Already in watchlist.' });
    }
    res.status(500).json({ error: 'Failed to add to watchlist.' });
  }
});

// DELETE /api/users/watchlist/:domain
router.delete('/watchlist/:domain', authenticate, async (req, res) => {
  try {
    await db.execute(
      'DELETE FROM watchlist WHERE user_id = ? AND domain_name = ?',
      [req.user.id, req.params.domain]
    );
    res.json({ success: true, message: 'Removed from watchlist.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove from watchlist.' });
  }
});

module.exports = router;
