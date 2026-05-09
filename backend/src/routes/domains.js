// ============================================================
// FILE: backend/src/routes/domains.js
// Tech Stack: Node.js + Express
// PURPOSE: Domain search, trending, availability, and listing routes
// ============================================================

const express    = require('express');
const router     = express.Router();
const { authenticate, optionalAuth } = require('../middleware/auth');
const { aggregateSearch, checkAvailability, getTrendingDomains } = require('../services/domainAggregator');
const { scoreDomain, estimateValue, getMarketAnalysis } = require('../services/aiIntelligence');
const db = require('../db/connection');

// GET /api/domains/search?q=defi&providers=ens,unstoppable
router.get('/search', optionalAuth, async (req, res) => {
  try {
    const { q, providers, limit = 20 } = req.query;
    if (!q || q.trim().length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    }

    const providerList = providers ? providers.split(',') : ['ens', 'unstoppable'];
    const results      = await aggregateSearch(q.trim(), { providers: providerList, limit: parseInt(limit) });

    // Log search for analytics
    await db.execute(
      `INSERT INTO platform_stats (stat_date, total_searches)
       VALUES (CURDATE(), 1)
       ON DUPLICATE KEY UPDATE total_searches = total_searches + 1`
    ).catch(() => {});

    res.json({ success: true, query: q, count: results.length, results });

  } catch (err) {
    console.error('Domain search error:', err);
    res.status(500).json({ error: 'Search failed. Please try again.' });
  }
});

// GET /api/domains/trending
router.get('/trending', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const domains = await getTrendingDomains(parseInt(limit));
    res.json({ success: true, count: domains.length, domains });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch trending domains.' });
  }
});

// GET /api/domains/check/:domain (e.g. /check/vitalik.eth)
router.get('/check/:domain', async (req, res) => {
  try {
    const result = await checkAvailability(req.params.domain);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: 'Availability check failed.' });
  }
});

// GET /api/domains/score/:domain
router.get('/score/:domain', async (req, res) => {
  try {
    const score = await scoreDomain(req.params.domain);
    res.json({ success: true, ...score });
  } catch (err) {
    res.status(500).json({ error: 'Domain scoring failed.' });
  }
});

// GET /api/domains/estimate/:domain
router.get('/estimate/:domain', async (req, res) => {
  try {
    const estimate = await estimateValue(req.params.domain);
    res.json({ success: true, ...estimate });
  } catch (err) {
    res.status(500).json({ error: 'Value estimation failed.' });
  }
});

// GET /api/domains/market-analysis
router.get('/market-analysis', async (req, res) => {
  try {
    const analysis = await getMarketAnalysis();
    res.json({ success: true, analysis });
  } catch (err) {
    res.status(500).json({ error: 'Market analysis unavailable.' });
  }
});

// GET /api/domains/keywords
router.get('/keywords', async (req, res) => {
  try {
    const [keywords] = await db.execute(
      'SELECT * FROM trending_keywords WHERE is_active = 1 ORDER BY trend_score DESC LIMIT 50'
    );
    res.json({ success: true, keywords });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch keywords.' });
  }
});

// GET /api/domains/inventory (platform-owned domains for sale)
router.get('/inventory', async (req, res) => {
  try {
    const { page = 1, limit = 20, sort = 'score', order = 'DESC' } = req.query;
    const safeLimit  = Math.max(1, parseInt(limit) || 20);
    const safePage   = Math.max(1, parseInt(page)  || 1);
    const offset     = (safePage - 1) * safeLimit;
    const allowed    = ['score', 'list_price', 'listed_at', 'view_count'];
    const sortCol    = allowed.includes(sort) ? sort : 'score';
    const safeOrder  = order === 'ASC' ? 'ASC' : 'DESC';

    // Direct interpolation for LIMIT/OFFSET — avoids mysql2 prepared-stmt bug
    const [domains] = await db.execute(
      `SELECT * FROM domains WHERE status = 'listed' AND source_mode = 'inventory'
       ORDER BY ${sortCol} ${safeOrder}
       LIMIT ${safeLimit} OFFSET ${offset}`
    );

    const [[{ total }]] = await db.execute(
      "SELECT COUNT(*) as total FROM domains WHERE status = 'listed' AND source_mode = 'inventory'"
    );

    res.json({ success: true, domains, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch inventory.' });
  }
});

module.exports = router;