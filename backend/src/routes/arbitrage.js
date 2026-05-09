// ============================================================
// FILE: backend/src/routes/arbitrage.js
// Tech Stack: Node.js + Express
// ============================================================

const express = require('express');
const router  = express.Router();
const { authenticate } = require('../middleware/auth');
const { routeExecution, getArbitrageStats } = require('../services/arbitrageEngine');

// POST /api/arbitrage/execute
// Body: { domainName, mode, affiliateUrl, domainId, price }
router.post('/execute', optionalAuth, async (req, res) => {
  try {
    const { domainName, mode, affiliateUrl, domainId, price, targetSellPrice } = req.body;

    if (!domainName && !domainId) {
      return res.status(400).json({ error: 'domainName or domainId required.' });
    }

    const result = await routeExecution(domainName, req.user?.id, {
      mode, affiliateUrl, domainId, price, targetSellPrice
    });

    res.json(result);
  } catch (err) {
    console.error('Arbitrage execute error:', err);
    res.status(500).json({ error: 'Execution failed. Please try again.' });
  }
});

// GET /api/arbitrage/stats?days=30
router.get('/stats', authenticate, async (req, res) => {
  try {
    const stats = await getArbitrageStats(parseInt(req.query.days) || 30);
    res.json({ success: true, ...stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});

// Declare optionalAuth here (since it's used above)
function optionalAuth(req, res, next) {
  const { authenticate: auth } = require('../middleware/auth');
  const header = req.headers.authorization;
  if (!header) return next();
  auth(req, res, next);
}

module.exports = router;
