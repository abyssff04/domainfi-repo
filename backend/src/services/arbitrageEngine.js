// ============================================================
// FILE: backend/src/services/arbitrageEngine.js
// Tech Stack: Node.js
// PURPOSE: The core profit-generation engine. Handles all 3
//          domain execution modes:
//          1. Affiliate Mode — safe redirect + commission
//          2. Smart Purchase — instant re-check + auto-buy
//          3. Inventory Mode — sell platform-owned domains
// ============================================================

const axios = require('axios');
const db    = require('../db/connection');
const { checkAvailability } = require('./domainAggregator');

// ============================================================
// EXECUTION MODE 1: AFFILIATE REDIRECT
// Safest mode. User clicks buy → we redirect → we earn fee.
// No capital at risk. Pure commission revenue.
// ============================================================
async function executeAffiliate(domainName, userId, affiliateUrl) {
  try {
    // Log the click for analytics and affiliate tracking
    await db.execute(
      `INSERT INTO domain_transactions
       (domain_id, user_id, tx_type, status, execution_mode, source_api, metadata)
       VALUES (
         (SELECT id FROM domains WHERE full_domain = ? LIMIT 1),
         ?, 'affiliate_redirect', 'completed', 'affiliate', 'affiliate_click',
         JSON_OBJECT('affiliate_url', ?, 'timestamp', NOW())
       )`,
      [domainName, userId || null, affiliateUrl]
    ).catch(() => {}); // non-blocking — don't fail if domain not in DB

    // Increment view count
    await db.execute(
      'UPDATE domains SET view_count = view_count + 1 WHERE full_domain = ?',
      [domainName]
    ).catch(() => {});

    return {
      mode:          'affiliate',
      action:        'redirect',
      affiliate_url: affiliateUrl,
      message:       'Redirecting to provider...',
      success:       true
    };

  } catch (err) {
    console.error('Affiliate execution error:', err.message);
    return { success: false, error: err.message, mode: 'affiliate' };
  }
}

// ============================================================
// EXECUTION MODE 2: SMART PURCHASE (Semi-Automated Arbitrage)
// User clicks buy → system instantly re-checks availability
// → attempts API purchase → assigns or relists → notifies user
// ============================================================
async function executeSmartPurchase(domainName, userId, options = {}) {
  const { targetSellPrice, provider = 'unstoppable' } = options;
  
  // Create an arbitrage job record to track this execution
  let jobId;
  try {
    const [result] = await db.execute(
      `INSERT INTO arbitrage_jobs
       (domain_name, sell_price, status, buy_provider, triggered_by, user_id)
       VALUES (?, ?, 'running', ?, 'manual', ?)`,
      [domainName, targetSellPrice || null, provider, userId || null]
    );
    jobId = result.insertId;
  } catch (dbErr) {
    console.warn('Could not create arbitrage job record:', dbErr.message);
  }

  try {
    // STEP 1: Re-check availability (race condition protection)
    console.log(`🔍 [Arbitrage] Re-checking availability: ${domainName}`);
    const availability = await checkAvailability(domainName);

    if (!availability.available) {
      await updateArbitrageJob(jobId, 'failed', { error: 'Domain no longer available' });
      return {
        success: false,
        mode:    'smart_purchase',
        message: 'Sorry! This domain was just taken. We checked in real-time for you.',
        suggestion: `Try searching for similar variations of "${domainName.split('.')[0]}"`
      };
    }

    // STEP 2: Attempt to purchase via API
    console.log(`💳 [Arbitrage] Attempting purchase: ${domainName}`);
    const purchaseResult = await attemptApiPurchase(domainName, provider, availability.price_usd);

    if (purchaseResult.success) {
      // STEP 3: Assign to user or relist at markup
      const markup      = calculateMarkup(availability.price_usd);
      const relistPrice = (availability.price_usd || 0) * markup;

      // Save to our domain inventory
      await db.execute(
        `INSERT INTO domains (name, tld, provider, status, owner_address, list_price, purchase_price, source_mode, tx_hash)
         VALUES (?, ?, ?, 'listed', ?, ?, ?, 'smart_purchase', ?)
         ON DUPLICATE KEY UPDATE status = 'listed', list_price = VALUES(list_price)`,
        [
          domainName.split('.')[0],
          '.' + domainName.split('.').slice(1).join('.'),
          provider,
          userId ? `user_${userId}` : 'platform',
          relistPrice,
          availability.price_usd,
          purchaseResult.tx_hash || null
        ]
      ).catch(err => console.warn('Domain save failed:', err.message));

      await updateArbitrageJob(jobId, 'completed', {
        buy_price:      availability.price_usd,
        sell_price:     relistPrice,
        actual_profit:  relistPrice - (availability.price_usd || 0),
        buy_tx_hash:    purchaseResult.tx_hash
      });

      return {
        success:      true,
        mode:         'smart_purchase',
        domain:       domainName,
        buy_price:    availability.price_usd,
        your_price:   relistPrice,
        profit:       relistPrice - (availability.price_usd || 0),
        tx_hash:      purchaseResult.tx_hash,
        message:      `✅ Domain secured! Listed at $${relistPrice.toFixed(2)}`
      };

    } else {
      await updateArbitrageJob(jobId, 'failed', { error: purchaseResult.error });
      return {
        success:  false,
        mode:     'smart_purchase',
        message:  purchaseResult.error || 'Purchase failed. Try again or use affiliate mode.',
        fallback: availability.affiliate_url
      };
    }

  } catch (err) {
    await updateArbitrageJob(jobId, 'failed', { error: err.message });
    return {
      success: false,
      mode:    'smart_purchase',
      error:   err.message,
      message: 'An error occurred. The domain may still be available — try the direct link.'
    };
  }
}

// ============================================================
// EXECUTION MODE 3: INVENTORY MODE
// Platform owns the domain. Pure profit on sale.
// ============================================================
async function executeInventorySale(domainId, userId, offeredPrice = null) {
  try {
    // Fetch domain from our DB
    const [rows] = await db.execute(
      'SELECT * FROM domains WHERE id = ? AND status = ?',
      [domainId, 'listed']
    );

    if (rows.length === 0) {
      return { success: false, message: 'Domain not found or not available.' };
    }

    const domain       = rows[0];
    const finalPrice   = offeredPrice || domain.list_price;
    const platformFee  = finalPrice * (parseFloat(process.env.PLATFORM_FEE_PERCENT || 5) / 100);
    const profit       = finalPrice - (domain.purchase_price || 0) - platformFee;

    // Begin a DB transaction for atomicity
    const conn = await db.getTransactionConnection();
    await conn.beginTransaction();

    try {
      // Mark domain as sold
      await conn.execute(
        'UPDATE domains SET status = ?, sold_at = NOW() WHERE id = ?',
        ['sold', domainId]
      );

      // Record the transaction
      await conn.execute(
        `INSERT INTO domain_transactions
         (domain_id, user_id, tx_type, amount, profit, status, execution_mode)
         VALUES (?, ?, 'sale', ?, ?, 'completed', 'inventory')`,
        [domainId, userId, finalPrice, profit]
      );

      // Update platform stats
      await conn.execute(
        `INSERT INTO platform_stats (stat_date, total_purchases, total_revenue, total_profit)
         VALUES (CURDATE(), 1, ?, ?)
         ON DUPLICATE KEY UPDATE
           total_purchases = total_purchases + 1,
           total_revenue   = total_revenue + VALUES(total_revenue),
           total_profit    = total_profit  + VALUES(total_profit)`,
        [finalPrice, profit]
      );

      await conn.commit();
      conn.release();

      return {
        success:     true,
        mode:        'inventory',
        domain:      domain.full_domain,
        final_price: finalPrice,
        platform_fee: platformFee,
        profit,
        message:     `✅ Sale completed! Revenue: $${finalPrice.toFixed(2)}`
      };

    } catch (err) {
      await conn.rollback();
      conn.release();
      throw err;
    }

  } catch (err) {
    console.error('Inventory sale error:', err.message);
    return { success: false, error: err.message };
  }
}

// ============================================================
// ROUTE TRAFFIC: Detect best execution mode and route
// ============================================================
async function routeExecution(domainName, userId, options = {}) {
  const { mode, affiliateUrl, domainId } = options;

  switch (mode) {
    case 'affiliate':
      return executeAffiliate(domainName, userId, affiliateUrl);

    case 'smart_purchase':
      return executeSmartPurchase(domainName, userId, options);

    case 'inventory':
      return executeInventorySale(domainId, userId, options.price);

    default:
      // Auto-detect: if we own it → inventory, else → affiliate
      if (domainId) return executeInventorySale(domainId, userId);
      return executeAffiliate(domainName, userId, affiliateUrl);
  }
}

// ============================================================
// GET ARBITRAGE PERFORMANCE STATS (Admin use)
// ============================================================
async function getArbitrageStats(days = 30) {
  const [stats] = await db.execute(
    `SELECT
       COUNT(*) as total_jobs,
       SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as wins,
       SUM(CASE WHEN status = 'failed'    THEN 1 ELSE 0 END) as losses,
       SUM(actual_profit) as total_profit,
       AVG(actual_profit) as avg_profit,
       MAX(actual_profit) as best_trade
     FROM arbitrage_jobs
     WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [days]
  );

  const [recentJobs] = await db.execute(
    `SELECT aj.*, u.username
     FROM arbitrage_jobs aj
     LEFT JOIN users u ON aj.user_id = u.id
     ORDER BY aj.created_at DESC LIMIT 20`
  );

  return {
    summary:     stats[0],
    recent_jobs: recentJobs,
    period_days: days
  };
}

// ============================================================
// HELPER: Attempt actual domain purchase via API
// In production: integrate Namecheap, GoDaddy, or registrar APIs
// ============================================================
async function attemptApiPurchase(domainName, provider, buyPrice) {
  // ⚠️  PRODUCTION NOTE:
  // This is where you'd call the actual registrar/provider API.
  // Example providers:
  //   - Namecheap API: https://api.namecheap.com/xml.response
  //   - GoDaddy API: https://api.godaddy.com/v1/domains/purchase
  //   - Unstoppable: their mint API
  //
  // For MVP/development, we simulate the result:

  console.log(`📋 [ArbitrageEngine] Simulating purchase of ${domainName} via ${provider}`);

  // Check if auto-buy is enabled in admin settings
  const [settings] = await db.execute(
    "SELECT setting_value FROM admin_settings WHERE setting_key = 'auto_buy_enabled'"
  ).catch(() => [[{ setting_value: 'false' }]]);

  const autoBuyEnabled = settings[0]?.setting_value === 'true';
  const maxPrice       = parseFloat(process.env.MAX_AUTO_BUY_USD || 500);

  if (!autoBuyEnabled) {
    return { success: false, error: 'Auto-buy is currently disabled by admin.' };
  }

  if (buyPrice > maxPrice) {
    return { success: false, error: `Price $${buyPrice} exceeds max auto-buy limit of $${maxPrice}.` };
  }

  // Simulate 80% success rate for demo
  if (Math.random() < 0.8) {
    return {
      success:  true,
      tx_hash:  `0x${Math.random().toString(16).slice(2).padEnd(64, '0')}`,
      provider,
      price:    buyPrice
    };
  } else {
    return { success: false, error: 'API purchase failed: provider timeout. Please retry.' };
  }
}

// ── Markup multiplier based on buy price ──────────────────────
function calculateMarkup(buyPrice) {
  if (!buyPrice || buyPrice < 10)  return 3.0;  // 3x for cheap domains
  if (buyPrice < 50)               return 2.5;  // 2.5x for mid-range
  if (buyPrice < 200)              return 2.0;  // 2x for higher value
  return 1.5;                                    // 1.5x for expensive domains
}

async function updateArbitrageJob(jobId, status, data = {}) {
  if (!jobId) return;
  try {
    await db.execute(
      `UPDATE arbitrage_jobs SET
         status       = ?,
         buy_price    = COALESCE(?, buy_price),
         sell_price   = COALESCE(?, sell_price),
         actual_profit = COALESCE(?, actual_profit),
         buy_tx_hash  = COALESCE(?, buy_tx_hash),
         error_log    = COALESCE(?, error_log),
         completed_at = CASE WHEN ? IN ('completed','failed') THEN NOW() ELSE completed_at END
       WHERE id = ?`,
      [
        status,
        data.buy_price    || null,
        data.sell_price   || null,
        data.actual_profit || null,
        data.buy_tx_hash  || null,
        data.error        || null,
        status,
        jobId
      ]
    );
  } catch (err) {
    console.warn('Failed to update arbitrage job:', err.message);
  }
}

module.exports = {
  routeExecution,
  executeAffiliate,
  executeSmartPurchase,
  executeInventorySale,
  getArbitrageStats
};
