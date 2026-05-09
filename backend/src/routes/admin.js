// ============================================================
// FILE: backend/src/routes/admin.js
// Tech Stack: Node.js + Express
// PURPOSE: All admin-protected endpoints. Every route here
//          requires authenticateAdmin middleware.
// ============================================================

const express = require('express');
const router  = express.Router();
const { authenticateAdmin } = require('../middleware/auth');
const { getArbitrageStats } = require('../services/arbitrageEngine');
const { getSniperAlerts, markAlertRead } = require('../services/domainSniper');
const db = require('../db/connection');

// Apply admin auth to ALL routes in this file
router.use(authenticateAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const [[platformStats]]    = await db.execute('SELECT * FROM platform_stats ORDER BY stat_date DESC LIMIT 30');
    const [[totalRevenue]]     = await db.execute('SELECT SUM(amount) as total, SUM(profit) as profit FROM domain_transactions WHERE status = "completed"');
    const [[userCount]]        = await db.execute('SELECT COUNT(*) as count FROM users');
    const [[domainCount]]      = await db.execute('SELECT COUNT(*) as count FROM domains');
    const [[pendingArbitrage]] = await db.execute('SELECT COUNT(*) as count FROM arbitrage_jobs WHERE status = "running"');
    const [recentTx]           = await db.execute(
      'SELECT dt.*, d.full_domain, u.username FROM domain_transactions dt LEFT JOIN domains d ON dt.domain_id = d.id LEFT JOIN users u ON dt.user_id = u.id ORDER BY dt.created_at DESC LIMIT 10'
    );
    const sniperAlerts = await getSniperAlerts(10, true);
    const arbStats     = await getArbitrageStats(7);

    res.json({
      success: true,
      overview: {
        total_revenue:       totalRevenue?.total || 0,
        total_profit:        totalRevenue?.profit || 0,
        total_users:         userCount?.count || 0,
        total_domains:       domainCount?.count || 0,
        pending_arbitrage:   pendingArbitrage?.count || 0,
        unread_alerts:       sniperAlerts.length
      },
      recent_transactions: recentTx,
      sniper_alerts:       sniperAlerts,
      arbitrage_stats:     arbStats,
      platform_stats:      platformStats
    });

  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ error: 'Failed to load dashboard.' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const safeLimit = Math.max(1, parseInt(limit) || 20);
    const safePage  = Math.max(1, parseInt(page)  || 1);
    const offset    = (safePage - 1) * safeLimit;

    let query, params;
    if (search) {
      query  = `SELECT id, username, email, wallet_address, role, is_flagged, total_spent, total_earned, created_at
                FROM users
                WHERE username LIKE ? OR email LIKE ? OR wallet_address LIKE ?
                ORDER BY created_at DESC
                LIMIT ${safeLimit} OFFSET ${offset}`;
      params = [`%${search}%`, `%${search}%`, `%${search}%`];
    } else {
      query  = `SELECT id, username, email, wallet_address, role, is_flagged, total_spent, total_earned, created_at
                FROM users
                ORDER BY created_at DESC
                LIMIT ${safeLimit} OFFSET ${offset}`;
      params = [];
    }

    const [users] = await db.execute(query, params);
    res.json({ success: true, users, page: safePage });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// PATCH /api/admin/users/:id/flag
router.patch('/users/:id/flag', async (req, res) => {
  try {
    const { flagged } = req.body;
    await db.execute('UPDATE users SET is_flagged = ? WHERE id = ?', [flagged ? 1 : 0, req.params.id]);
    res.json({ success: true, message: flagged ? 'User flagged.' : 'User unflagged.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user flag.' });
  }
});

// GET /api/admin/domains
router.get('/domains', async (req, res) => {
  try {
    const [domains] = await db.execute(
      `SELECT d.*, u.username as lister_name FROM domains d
       LEFT JOIN users u ON d.listed_by = u.id
       ORDER BY d.listed_at DESC LIMIT 50`
    );
    res.json({ success: true, domains });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch domains.' });
  }
});

// POST /api/admin/domains (add domain to inventory)
router.post('/domains', async (req, res) => {
  try {
    const { name, tld, provider, list_price, purchase_price, category, is_featured, source_mode, affiliate_url } = req.body;
    if (!name || !tld) return res.status(400).json({ error: 'Name and TLD required.' });

    const [result] = await db.execute(
      `INSERT INTO domains (name, tld, provider, status, listed_by, list_price, purchase_price, category, is_featured, source_mode, affiliate_url)
       VALUES (?, ?, ?, 'listed', ?, ?, ?, ?, ?, ?, ?)`,
      [name, tld, provider || 'manual', req.user.id, list_price || null, purchase_price || null, category || null, is_featured ? 1 : 0, source_mode || 'inventory', affiliate_url || null]
    );

    res.json({ success: true, id: result.insertId, message: 'Domain listed successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add domain.' });
  }
});

// DELETE /api/admin/domains/:id
router.delete('/domains/:id', async (req, res) => {
  try {
    await db.execute('DELETE FROM domains WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Domain removed.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove domain.' });
  }
});

// GET /api/admin/alerts
router.get('/alerts', async (req, res) => {
  try {
    const alerts = await getSniperAlerts(50, req.query.unread === 'true');
    res.json({ success: true, alerts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts.' });
  }
});

// PATCH /api/admin/alerts/:id/read
router.patch('/alerts/:id/read', async (req, res) => {
  try {
    await markAlertRead(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark alert.' });
  }
});

// GET /api/admin/settings
router.get('/settings', async (req, res) => {
  try {
    const [settings] = await db.execute('SELECT * FROM admin_settings');
    const settingsMap = {};
    settings.forEach(s => { settingsMap[s.setting_key] = s.setting_value; });
    res.json({ success: true, settings: settingsMap });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

// PUT /api/admin/settings
router.put('/settings', async (req, res) => {
  try {
    const { settings } = req.body;
    for (const [key, value] of Object.entries(settings)) {
      await db.execute(
        'UPDATE admin_settings SET setting_value = ? WHERE setting_key = ?',
        [String(value), key]
      );
    }
    res.json({ success: true, message: 'Settings updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

module.exports = router;