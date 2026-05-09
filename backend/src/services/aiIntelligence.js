// ============================================================
// FILE: backend/src/services/aiIntelligence.js
// Tech Stack: Node.js + Anthropic Claude API
// PURPOSE: AI-powered domain generation, scoring, and analysis.
//          Uses Claude to think like an expert domainer.
// ============================================================

const Anthropic = require('@anthropic-ai/sdk');
const db        = require('../db/connection');

// Initialize the Anthropic client
const anthropic = new Anthropic({
  apiKey:  process.env.ANTHROPIC_API_KEY,
  timeout: 30000,  // 30-second timeout
});

// ── Model to use ─────────────────────────────────────────────
// Use claude-3-5-sonnet — works with all recent SDK versions
const MODEL = 'claude-3-5-sonnet-20241022';

// ============================================================
// DOMAIN GENERATOR
// Takes a user's idea and generates premium, brandable Web3
// domain names across multiple TLDs
// ============================================================
async function generateDomains(prompt, options = {}) {
  const { category = 'general', count = 20, tlds = ['.eth', '.sol', '.nft', '.crypto'] } = options;

  const systemPrompt = `You are DomainFI's elite Web3 domain strategist — a senior domainer with 15 years of experience 
who has made millions flipping premium digital assets. You combine the domain expertise of a GoDaddy broker, 
the trend awareness of a crypto OG, and the brand intuition of a Silicon Valley naming consultant.

Your task: Generate highly premium, brandable, short, memorable Web3 domain names.
Focus on: cryptocurrency, DeFi, NFTs, DAOs, AI agents, blockchain infrastructure, Web3 apps.

Rules:
- Prefer 3-8 character names (shorter = more valuable)
- Mix letter patterns: acronyms, portmanteaus, invented words, compound words
- Think: would a DeFi protocol, NFT project, or crypto startup pay $10k+ for this?
- Consider current trends: AI agents, L2s, restaking, intent-based systems, memecoins
- Generate diverse names — don't repeat patterns
- Output ONLY valid JSON, no markdown, no explanation`;

  const userMessage = `Generate ${count} premium Web3 domain names for this concept: "${prompt}"
Category: ${category}
Target TLDs: ${tlds.join(', ')}

Return a JSON array with this exact structure (NO markdown, NO backticks):
[
  {
    "name": "domainname",
    "tld": ".eth",
    "full_domain": "domainname.eth",
    "rationale": "One sentence why this is valuable",
    "category": "DeFi/Gaming/AI/Meme/etc",
    "estimated_value_usd": 500,
    "score": 85,
    "keywords": ["keyword1", "keyword2"]
  }
]`;

  try {
    const response = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 2000,
      system:     systemPrompt,
      messages:   [{ role: 'user', content: userMessage }]
    });

    const text = response.content[0].text.trim();

    // Parse the JSON response
    let suggestions;
    try {
      suggestions = JSON.parse(text);
    } catch {
      // Try to extract JSON from text if Claude added any wrapping
      const match = text.match(/\[[\s\S]*\]/);
      suggestions = match ? JSON.parse(match[0]) : [];
    }

    // Save to database for analytics
    try {
      await db.execute(
        'INSERT INTO ai_domain_suggestions (prompt, category, suggestions, model_used) VALUES (?, ?, ?, ?)',
        [prompt, category, JSON.stringify(suggestions), MODEL]
      );
    } catch (dbErr) {
      console.warn('Failed to save AI suggestions to DB:', dbErr.message);
    }

    return {
      success:     true,
      prompt,
      category,
      suggestions,
      generated_at: new Date().toISOString()
    };

  } catch (err) {
    console.error('AI Domain Generator error:', err.message);
    
    // Return intelligent fallback if Claude API fails
    return {
      success:     false,
      error:       err.message,
      suggestions: generateFallbackDomains(prompt, tlds),
      generated_at: new Date().toISOString()
    };
  }
}

// ============================================================
// DOMAIN SCORER
// Analyzes a domain name and returns a detailed score + value
// ============================================================
async function scoreDomain(domainName) {
  // First check our DB cache
  const [cached] = await db.execute(
    'SELECT * FROM domain_scores WHERE domain_name = ? AND TIMESTAMPDIFF(HOUR, scored_at, NOW()) < 24',
    [domainName]
  );
  if (cached.length > 0) return cached[0];

  const systemPrompt = `You are a Web3 domain valuation expert. Score domains like an experienced domainer 
who has sold thousands of premium digital assets. Be precise, data-driven, and realistic.
Output ONLY valid JSON.`;

  const userMessage = `Score this Web3 domain: "${domainName}"

Analyze these exact dimensions:
1. length_score (0-100): shorter names score higher. 3 chars = 100, 4 = 90, 5 = 80, 6-8 = 60-75, 9-12 = 40-60, 13+ = 20-40
2. keyword_score (0-100): relevance to high-value Web3 keywords (DeFi, AI, ETH, sol, pay, fi, x, swap, etc.)
3. trend_score (0-100): alignment with 2024-2025 hot trends (AI agents, L2, restaking, memecoins)
4. rarity_score (0-100): how unique/scarce this name pattern is
5. sales_score (0-100): estimate based on comparable sales in the domain market

Return ONLY this JSON:
{
  "domain_name": "${domainName}",
  "length_score": 75,
  "keyword_score": 80,
  "trend_score": 85,
  "rarity_score": 70,
  "sales_score": 65,
  "total_score": 75,
  "estimated_value_usd": 2500,
  "grade": "B+",
  "analysis": "Detailed 2-3 sentence analysis of why this domain has value or not",
  "strengths": ["short", "DeFi keyword", "memorable"],
  "weaknesses": ["common pattern", "competitive TLD"],
  "best_tld": ".eth",
  "comparable_sales": ["example1.eth sold for $5k", "example2.crypto sold for $2k"]
}`;

  try {
    const response = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 1000,
      system:     systemPrompt,
      messages:   [{ role: 'user', content: userMessage }]
    });

    const text  = response.content[0].text.trim();
    let scoreData;
    try {
      scoreData = JSON.parse(text);
    } catch {
      const match = text.match(/\{[\s\S]*\}/);
      scoreData   = match ? JSON.parse(match[0]) : null;
    }

    if (!scoreData) throw new Error('Failed to parse score data');

    // Save to DB
    await db.execute(
      `INSERT INTO domain_scores
       (domain_name, length_score, keyword_score, trend_score, rarity_score, sales_score, total_score, estimated_value, analysis)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE total_score = VALUES(total_score), scored_at = NOW()`,
      [
        domainName,
        scoreData.length_score,
        scoreData.keyword_score,
        scoreData.trend_score,
        scoreData.rarity_score,
        scoreData.sales_score,
        scoreData.total_score,
        scoreData.estimated_value_usd,
        scoreData.analysis
      ]
    ).catch(err => console.warn('Score DB insert failed:', err.message));

    return scoreData;

  } catch (err) {
    console.error('Domain Scorer error:', err.message);
    return computeFallbackScore(domainName);
  }
}

// ============================================================
// DOMAIN VALUE ESTIMATOR
// Combines AI analysis with historical data
// ============================================================
async function estimateValue(domainName) {
  const score = await scoreDomain(domainName);
  
  // Fetch comparable sales from DB if available
  const [comparables] = await db.execute(
    `SELECT full_domain, list_price, sold_at
     FROM domains WHERE status = 'sold' AND score > 60
     ORDER BY sold_at DESC LIMIT 5`
  ).catch(() => [[]]);

  return {
    domain:           domainName,
    score,
    comparable_sales: comparables,
    market_context: {
      eth_price:    2800,  // would be fetched from price API in production
      sol_price:    150,
      trending_up:  score.trend_score > 75,
      recommendation: score.total_score >= 80 ? 'Strong Buy' :
                     score.total_score >= 60 ? 'Buy'        :
                     score.total_score >= 40 ? 'Hold'       : 'Pass'
    }
  };
}

// ============================================================
// AI MARKET ANALYSIS
// Generates narrative market insights for the dashboard
// ============================================================
async function getMarketAnalysis() {
  const cacheKey = 'market_analysis';
  
  // Check DB cache (valid for 1 hour)
  try {
    const [cached] = await db.execute(
      'SELECT response_data FROM api_cache WHERE cache_key = ? AND expires_at > NOW()',
      [cacheKey]
    );
    if (cached.length > 0) return cached[0].response_data;
  } catch (_) {}

  const systemPrompt = `You are DomainFI's AI market analyst. Provide concise, actionable Web3 domain market insights.
Be specific, data-driven, and speak like a professional domainer. Output ONLY JSON.`;

  const today = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const userMessage = `Generate a Web3 domain market analysis for ${today}.

Return ONLY this JSON:
{
  "market_sentiment": "bullish|bearish|neutral",
  "hot_categories": ["AI agents", "L2 infrastructure", "memecoins"],
  "trending_keywords": ["agent", "zk", "blast", "ai", "pepe"],
  "opportunity_alert": "One actionable tip about a specific domain opportunity right now",
  "price_trends": {
    ".eth": "stable",
    ".sol": "rising",
    ".crypto": "declining"
  },
  "whale_activity": "Brief description of recent high-value domain transactions",
  "weekly_forecast": "2-3 sentence prediction for the week ahead"
}`;

  try {
    const response = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: 800,
      system:     systemPrompt,
      messages:   [{ role: 'user', content: userMessage }]
    });

    const text = response.content[0].text.trim();
    let analysis;
    try {
      analysis = JSON.parse(text);
    } catch {
      const match = text.match(/\{[\s\S]*\}/);
      analysis   = match ? JSON.parse(match[0]) : getDefaultMarketAnalysis();
    }

    // Cache for 1 hour
    await db.execute(
      `INSERT INTO api_cache (cache_key, response_data, source_api, expires_at)
       VALUES (?, ?, 'claude_ai', DATE_ADD(NOW(), INTERVAL 1 HOUR))
       ON DUPLICATE KEY UPDATE response_data = VALUES(response_data), expires_at = VALUES(expires_at)`,
      [cacheKey, JSON.stringify(analysis)]
    ).catch(() => {});

    return analysis;

  } catch (err) {
    // Log the FULL error so we can diagnose API key / network issues
    console.warn('Market analysis AI error:', err.message);
    if (err.status) console.warn('  → HTTP status:', err.status);
    if (err.error)  console.warn('  → Error detail:', JSON.stringify(err.error));
    return getDefaultMarketAnalysis();
  }
}

// ============================================================
// FALLBACK FUNCTIONS
// Used when Claude API is unavailable
// ============================================================
function generateFallbackDomains(prompt, tlds) {
  const suffixes = ['fi', 'dao', 'x', 'ai', 'pay', 'lab', 'hub', 'pro'];
  const results  = [];
  const cleanPrompt = prompt.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);

  tlds.forEach(tld => {
    suffixes.slice(0, 3).forEach(suffix => {
      const name = `${cleanPrompt}${suffix}`;
      results.push({
        name,
        tld,
        full_domain:        `${name}${tld}`,
        rationale:          `Combines "${prompt}" with "${suffix}" for a brandable Web3 name`,
        category:           'General',
        estimated_value_usd: Math.floor(100 + Math.random() * 900),
        score:              Math.floor(50 + Math.random() * 40),
        keywords:           [cleanPrompt, suffix]
      });
    });
  });

  return results;
}

function computeFallbackScore(domainName) {
  const name   = domainName.split('.')[0];
  const length = name.length;
  const highValueKeywords = ['ai', 'fi', 'eth', 'sol', 'dao', 'nft', 'defi', 'swap', 'pay'];
  const keywordBonus = highValueKeywords.some(k => name.includes(k)) ? 20 : 0;

  const lengthScore   = length <= 3 ? 100 : length <= 5 ? 80 : length <= 8 ? 60 : 40;
  const keywordScore  = keywordBonus + Math.floor(Math.random() * 30);
  const trendScore    = Math.floor(40 + Math.random() * 40);
  const rarityScore   = Math.floor(30 + Math.random() * 50);
  const salesScore    = Math.floor(30 + Math.random() * 40);
  const totalScore    = Math.floor((lengthScore + keywordScore + trendScore + rarityScore + salesScore) / 5);

  return {
    domain_name:         domainName,
    length_score:        lengthScore,
    keyword_score:       keywordScore,
    trend_score:         trendScore,
    rarity_score:        rarityScore,
    sales_score:         salesScore,
    total_score:         totalScore,
    estimated_value_usd: totalScore * 50,
    grade:               totalScore >= 80 ? 'A' : totalScore >= 70 ? 'B' : totalScore >= 60 ? 'C' : 'D',
    analysis:            `Score computed offline. ${domainName.split('.')[0].length}-character domain with${keywordBonus ? '' : 'out'} premium keywords.`,
    strengths:           lengthScore > 70 ? ['Short and memorable'] : ['Easy to pronounce'],
    weaknesses:          ['AI scoring unavailable — using formula-based estimate'],
    best_tld:            domainName.includes('.') ? `.${domainName.split('.').pop()}` : '.eth',
    comparable_sales:    []
  };
}

function getDefaultMarketAnalysis() {
  return {
    market_sentiment: 'bullish',
    hot_categories:   ['AI Agents', 'DeFi Infrastructure', 'Layer 2'],
    trending_keywords: ['agent', 'ai', 'zk', 'eigen', 'blast'],
    opportunity_alert: 'Short .sol domains (3-4 chars) are undervalued vs ENS equivalents',
    price_trends:      { '.eth': 'stable', '.sol': 'rising', '.crypto': 'neutral' },
    whale_activity:    'Multiple 5-figure .eth transactions detected this week',
    weekly_forecast:   'Expect continued demand for AI-themed domains. Monitor memecoin trends for quick arbitrage plays.'
  };
}

module.exports = {
  generateDomains,
  scoreDomain,
  estimateValue,
  getMarketAnalysis
};