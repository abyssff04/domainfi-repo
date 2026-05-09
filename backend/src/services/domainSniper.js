// ============================================================
// FILE: backend/src/services/domainSniper.js
// Tech Stack: Node.js + node-cron
// PURPOSE: Background service that continuously monitors
//          the Web3 domain market for opportunities.
//          Runs on a cron schedule, never sleeps.
//          Alerts admin of high-value targets.
// ============================================================

const cron = require('node-cron');
const db   = require('../db/connection');
const { scoreDomain } = require('./aiIntelligence');

// ── Singleton guard — prevents stacking cron instances on nodemon restart ──
let sniperStarted = false;

// ============================================================
// START THE SNIPER CRON JOBS
// Called once when the server starts
// ============================================================
function startSniperCron() {
  // Only ever start once per process — nodemon keeps the same process
  // when it hot-reloads, so this guard prevents duplicate cron stacks
  if (sniperStarted) {
    console.log('⚡ Sniper already running — skipping duplicate init');
    return;
  }
  sniperStarted = true;

  const intervalSeconds = parseInt(process.env.SNIPER_INTERVAL_SECONDS) || 300;

  // Convert seconds to cron expression, minimum 1 minute
  const intervalMinutes = Math.max(1, Math.floor(intervalSeconds / 60));
  const cronExpression  = `*/${intervalMinutes} * * * *`; // e.g. "*/5 * * * *"

  console.log(`🎯 Domain Sniper: scanning every ${intervalMinutes} minute(s)`);

  // SNIPER JOB 1: Check for high-value newly-registered domains
  cron.schedule(cronExpression, async () => {
    try {
      await scanForOpportunities();
    } catch (err) {
      console.warn('⚠️  Sniper scan error:', err.message);
    }
  });

  // SNIPER JOB 2: Update trending keywords (every 30 min)
  cron.schedule('*/30 * * * *', async () => {
    try {
      await updateTrendingKeywords();
    } catch (err) {
      console.warn('⚠️  Keyword update error:', err.message);
    }
  });

  // SNIPER JOB 3: Clean expired cache (every hour)
  cron.schedule('0 * * * *', async () => {
    try {
      await cleanExpiredCache();
    } catch (err) {
      console.warn('⚠️  Cache cleanup error:', err.message);
    }
  });

  // SNIPER JOB 4: Update platform daily stats (every day at midnight)
  cron.schedule('0 0 * * *', async () => {
    try {
      await updateDailyStats();
    } catch (err) {
      console.warn('⚠️  Daily stats error:', err.message);
    }
  });

  console.log('✅ All cron jobs initialized');
}

// ============================================================
// CORE SCANNER: Detects domain opportunities
// ============================================================
async function scanForOpportunities() {
  console.log('🔍 Sniper: Scanning for opportunities...');

  try {
    // Get trending keywords from DB
    const [keywords] = await db.execute(
      'SELECT keyword, category, trend_score FROM trending_keywords WHERE is_active = 1 ORDER BY trend_score DESC LIMIT 20'
    );

    const opportunities = [];

    // For each trending keyword, generate and score domain combinations
    for (const kw of keywords.slice(0, 5)) { // limit to 5 keywords per scan cycle
      const candidates = generateDomainCandidates(kw.keyword);

      for (const candidate of candidates.slice(0, 3)) { // 3 candidates per keyword
        try {
          // Score using our fast offline scorer (avoids hitting Claude API every scan)
          const score = await fastScore(candidate);

          if (score.total_score >= 75) { // only alert on high-scoring domains
            opportunities.push({
              domain:      candidate,
              score:       score.total_score,
              value:       score.estimated_value_usd,
              alert_type:  'trending',
              urgency:     score.total_score >= 90 ? 'critical' :
                          score.total_score >= 85 ? 'high' : 'medium',
              keyword:     kw.keyword,
              category:    kw.category
            });
          }
        } catch { continue; }
      }
    }

    // Save new opportunities to sniper_alerts table
    if (opportunities.length > 0) {
      for (const opp of opportunities) {
        await db.execute(
          `INSERT INTO sniper_alerts
           (domain_name, alert_type, urgency, score, estimated_value, metadata)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE score = VALUES(score), urgency = VALUES(urgency)`,
          [
            opp.domain,
            opp.alert_type,
            opp.urgency,
            opp.score,
            opp.value,
            JSON.stringify({ keyword: opp.keyword, category: opp.category })
          ]
        ).catch(() => {});
      }

      console.log(`⚡ Sniper found ${opportunities.length} opportunity/ies`);
    }

  } catch (err) {
    console.warn('Scan error:', err.message);
  }
}

// ============================================================
// FAST OFFLINE SCORER (no Claude API — formula-based)
// Used by the sniper to avoid API rate limits
// ============================================================
function fastScore(domainName) {
  const [name, ...tldParts] = domainName.split('.');
  const tld = tldParts.length > 0 ? '.' + tldParts.join('.') : '.eth';
  const len = name.length;

  const premiumTlds     = ['.eth', '.sol', '.nft', '.crypto'];
  const premiumKeywords = ['ai', 'fi', 'dao', 'eth', 'sol', 'pay', 'swap', 'x', 'pro'];

  const lengthScore   = len <= 3 ? 100 : len <= 4 ? 88 : len <= 5 ? 75 : len <= 7 ? 62 : len <= 9 ? 48 : 30;
  const keywordScore  = premiumKeywords.some(k => name.includes(k)) ? 80 : 45;
  const tldScore      = premiumTlds.includes(tld) ? 80 : 50;
  const rarityScore   = len <= 4 ? 90 : len <= 6 ? 65 : 40;
  const totalScore    = Math.round((lengthScore * 0.25) + (keywordScore * 0.30) + (tldScore * 0.15) + (rarityScore * 0.30));

  return {
    domain_name:         domainName,
    length_score:        lengthScore,
    keyword_score:       keywordScore,
    tld_score:           tldScore,
    rarity_score:        rarityScore,
    total_score:         totalScore,
    estimated_value_usd: totalScore * 45,
    grade:               totalScore >= 80 ? 'A' : totalScore >= 70 ? 'B' : totalScore >= 60 ? 'C' : 'D'
  };
}

// ============================================================
// GENERATE CANDIDATE DOMAINS FROM A KEYWORD
// ============================================================
function generateDomainCandidates(keyword) {
  const tlds    = ['.eth', '.sol', '.crypto', '.nft'];
  const suffixes = ['fi', 'dao', 'x', 'ai', 'pay', 'pro'];
  const prefixes = ['get', 'use', 'my'];

  const candidates = [];

  // Base keyword + tlds
  tlds.forEach(tld => candidates.push(`${keyword}${tld}`));

  // Keyword + suffix + primary tld
  suffixes.slice(0, 3).forEach(suf => candidates.push(`${keyword}${suf}.eth`));

  // Prefix + keyword + tld
  candidates.push(`${prefixes[0]}${keyword}.eth`);

  return candidates;
}

// ============================================================
// UPDATE TRENDING KEYWORDS
// ============================================================
async function updateTrendingKeywords() {
  // In production: call CoinGecko, Twitter API, or Dune Analytics
  // For now we update the trend scores with slight random variation to simulate live data
  try {
    await db.execute(
      `UPDATE trending_keywords
       SET trend_score = LEAST(100, GREATEST(0, trend_score + (RAND() * 6 - 3))),
           last_updated = NOW()
       WHERE is_active = 1`
    );
    console.log('📊 Trending keywords updated');
  } catch (err) {
    console.warn('Keyword update failed:', err.message);
  }
}

// ============================================================
// CLEAN EXPIRED CACHE
// ============================================================
async function cleanExpiredCache() {
  try {
    const [result] = await db.execute('DELETE FROM api_cache WHERE expires_at < NOW()');
    if (result.affectedRows > 0) {
      console.log(`🧹 Cleaned ${result.affectedRows} expired cache entries`);
    }
  } catch (err) {
    console.warn('Cache cleanup failed:', err.message);
  }
}

// ============================================================
// UPDATE DAILY STATS
// ============================================================
async function updateDailyStats() {
  try {
    await db.execute(
      `INSERT INTO platform_stats (stat_date, active_users, new_users)
       SELECT
         CURDATE() - INTERVAL 1 DAY,
         COUNT(DISTINCT user_id),
         COUNT(DISTINCT CASE WHEN DATE(created_at) = CURDATE() - INTERVAL 1 DAY THEN user_id END)
       FROM domain_transactions
       WHERE DATE(created_at) = CURDATE() - INTERVAL 1 DAY
       ON DUPLICATE KEY UPDATE
         active_users = VALUES(active_users),
         new_users    = VALUES(new_users)`
    );
    console.log('📈 Daily stats updated');
  } catch (err) {
    console.warn('Daily stats failed:', err.message);
  }
}

// ============================================================
// GET SNIPER ALERTS (for admin panel)
// ============================================================
async function getSniperAlerts(limit = 20, unreadOnly = false) {
  const whereClause = unreadOnly ? 'WHERE is_read = 0' : '';
  const [alerts] = await db.execute(
    `SELECT * FROM sniper_alerts ${whereClause}
     ORDER BY urgency = 'critical' DESC, urgency = 'high' DESC, score DESC, detected_at DESC
     LIMIT ?`,
    [limit]
  );
  return alerts;
}

async function markAlertRead(alertId) {
  await db.execute('UPDATE sniper_alerts SET is_read = 1 WHERE id = ?', [alertId]);
}

module.exports = {
  startSniperCron,
  scanForOpportunities,
  fastScore,
  getSniperAlerts,
  markAlertRead
};