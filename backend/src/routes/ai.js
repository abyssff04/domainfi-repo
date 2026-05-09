// ============================================================
// FILE: backend/src/routes/ai.js
// Tech Stack: Node.js + Express
// ============================================================
const express = require('express');
const router  = express.Router();
const { authenticate, optionalAuth } = require('../middleware/auth');
const { generateDomains, scoreDomain, getMarketAnalysis } = require('../services/aiIntelligence');

// POST /api/ai/generate
// Body: { prompt: "DeFi exchange", category: "Finance", count: 20 }
router.post('/generate', optionalAuth, async (req, res) => {
  try {
    const { prompt, category, count, tlds } = req.body;
    if (!prompt || prompt.trim().length < 2) {
      return res.status(400).json({ error: 'Prompt must be at least 2 characters.' });
    }
    const result = await generateDomains(prompt.trim(), {
      category: category || 'general',
      count:    Math.min(parseInt(count) || 20, 30),
      tlds:     tlds || ['.eth', '.sol', '.nft', '.crypto']
    });
    res.json(result);
  } catch (err) {
    console.error('AI generate error:', err);
    res.status(500).json({ error: 'AI generation failed. Please try again.' });
  }
});

// POST /api/ai/score
router.post('/score', async (req, res) => {
  try {
    const { domain } = req.body;
    if (!domain) return res.status(400).json({ error: 'Domain is required.' });
    const score = await scoreDomain(domain.trim().toLowerCase());
    res.json({ success: true, score });
  } catch (err) {
    res.status(500).json({ error: 'Scoring failed.' });
  }
});

// GET /api/ai/market
router.get('/market', async (req, res) => {
  try {
    const analysis = await getMarketAnalysis();
    res.json({ success: true, analysis });
  } catch (err) {
    res.status(500).json({ error: 'Market analysis failed.' });
  }
});

module.exports = router;


// ============================================================
// FILE: backend/src/routes/arbitrage.js
// ============================================================
// NOTE: This is a separate file. In your project, save each
// section as its own file in /backend/src/routes/
// For clarity, all routes are combined in this single file for review.
