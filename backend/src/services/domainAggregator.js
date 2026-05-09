// ============================================================
// FILE: backend/src/services/domainAggregator.js
// Tech Stack: Node.js + axios
// PURPOSE: The "heart" of DomainFI. This service aggregates
//          domain data from multiple Web3 providers (ENS,
//          Unstoppable, Bonfida, SpaceID) and normalizes
//          everything into a unified format.
// ARCHITECTURE: Modular — easy to add new providers.
// ============================================================

const axios = require('axios');
const db    = require('../db/connection');

// ── Cache TTL (seconds) ──────────────────────────────────────
const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 300;

// ============================================================
// PROVIDER REGISTRY
// Add new providers here without changing any other code
// ============================================================
const PROVIDERS = {
  // Ethereum Name Service (ENS) — .eth domains
  ens: {
    name:     'ENS',
    tld:      '.eth',
    chain:    'ethereum',
    baseUrl:  'https://api.thegraph.com/subgraphs/name/ensdomains/ens',
    logoUrl:  '/providers/ens.svg',
    enabled:  true,
    mode:     'affiliate', // all ENS → redirect to app.ens.domains
    affiliateBase: 'https://app.ens.domains'
  },
  // Unstoppable Domains — .crypto, .nft, .wallet, .x, .blockchain, etc.
  unstoppable: {
    name:     'Unstoppable',
    tld:      ['.crypto', '.nft', '.wallet', '.x', '.blockchain', '.888', '.dao'],
    chain:    'polygon',
    baseUrl:  'https://api.unstoppabledomains.com',
    apiKey:   process.env.UNSTOPPABLE_API_KEY,
    logoUrl:  '/providers/unstoppable.svg',
    enabled:  true,
    mode:     'affiliate',
    affiliateBase: 'https://unstoppabledomains.com'
  },
  // Bonfida — .sol domains (Solana)
  bonfida: {
    name:     'Bonfida SNS',
    tld:      '.sol',
    chain:    'solana',
    baseUrl:  process.env.BONFIDA_API_URL || 'https://naming-service-api.bonfida.com',
    logoUrl:  '/providers/solana.svg',
    enabled:  true,
    mode:     'affiliate',
    affiliateBase: 'https://naming.bonfida.org'
  },
  // SpaceID — .bnb, .arb, and more multi-chain domains
  spaceid: {
    name:     'Space ID',
    tld:      ['.bnb', '.arb'],
    chain:    'bnb',
    baseUrl:  'https://api.prd.space.id',
    apiKey:   process.env.SPACEID_API_KEY,
    logoUrl:  '/providers/spaceid.svg',
    enabled:  true,
    mode:     'affiliate',
    affiliateBase: 'https://space.id'
  }
};

// ============================================================
// CACHE HELPERS
// Uses MySQL api_cache table — avoids hammering external APIs
// ============================================================

async function getCached(key) {
  try {
    const [rows] = await db.execute(
      'SELECT response_data FROM api_cache WHERE cache_key = ? AND expires_at > NOW()',
      [key]
    );
    return rows.length > 0 ? rows[0].response_data : null;
  } catch { return null; }
}

async function setCache(key, data, source, ttlSeconds = CACHE_TTL) {
  try {
    await db.execute(
      `INSERT INTO api_cache (cache_key, response_data, source_api, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
       ON DUPLICATE KEY UPDATE response_data = VALUES(response_data),
       expires_at = VALUES(expires_at)`,
      [key, JSON.stringify(data), source, ttlSeconds]
    );
  } catch (err) {
    console.warn('Cache write failed:', err.message);
  }
}

// ============================================================
// DOMAIN DATA NORMALIZER
// Every provider returns different formats — we normalize them
// ============================================================
function normalizeDomain(raw, provider, source = 'api') {
  return {
    name:        raw.name || raw.domain || raw.label || '',
    tld:         raw.tld  || provider.tld || '',
    full_domain: raw.full_domain || `${raw.name}${raw.tld || provider.tld || ''}`,
    provider:    provider.name,
    chain:       raw.chain  || provider.chain,
    status:      raw.status || 'available',
    owner:       raw.owner  || raw.owner_address || null,
    price_usd:   raw.price_usd || raw.price || null,
    score:       raw.score  || 0,
    logo:        provider.logoUrl,
    mode:        raw.mode   || provider.mode,
    affiliate_url: raw.affiliate_url || buildAffiliateUrl(provider, raw.name, raw.tld),
    expires_at:  raw.expires_at || null,
    source,
    raw          // keep original for debugging
  };
}

function buildAffiliateUrl(provider, name, tld) {
  if (!provider.affiliateBase) return null;
  const domain = `${name}${tld || provider.tld || ''}`;
  switch (provider.name) {
    case 'ENS':          return `${provider.affiliateBase}/name/${domain}`;
    case 'Unstoppable':  return `${provider.affiliateBase}/search?searchTerm=${name}`;
    case 'Bonfida SNS':  return `${provider.affiliateBase}/#/search/${name}`;
    case 'Space ID':     return `${provider.affiliateBase}/search?name=${name}`;
    default:             return `${provider.affiliateBase}/${domain}`;
  }
}

// ============================================================
// ENS DOMAIN SEARCH (via The Graph subgraph)
// ============================================================
async function searchENS(query) {
  const cacheKey = `ens_search_${query}`;
  const cached   = await getCached(cacheKey);
  if (cached) return cached;

  try {
    // ENS uses a GraphQL API
    const gqlQuery = {
      query: `{
        domains(where: { name_contains: "${query.toLowerCase()}" }, first: 20,
                orderBy: createdAt, orderDirection: desc) {
          id
          name
          labelName
          labelhash
          owner { id }
          resolver { address }
          expiryDate
          registration { registrationDate cost }
        }
      }`
    };

    const response = await axios.post(PROVIDERS.ens.baseUrl, gqlQuery, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 8000
    });

    const domains = (response.data?.data?.domains || []).map(d => {
      const priceEth = d.registration?.cost
        ? (parseInt(d.registration.cost) / 1e18).toFixed(6)
        : null;

      return normalizeDomain({
        name:        d.labelName || d.name?.replace('.eth', ''),
        tld:         '.eth',
        full_domain: d.name,
        status:      d.owner?.id === '0x0000000000000000000000000000000000000000' ? 'available' : 'owned',
        owner:       d.owner?.id,
        price_usd:   priceEth ? (parseFloat(priceEth) * 2800).toFixed(2) : null, // rough ETH->USD
        expires_at:  d.expiryDate ? new Date(d.expiryDate * 1000).toISOString() : null
      }, PROVIDERS.ens, 'ens_graph');
    });

    await setCache(cacheKey, domains, 'ens');
    return domains;

  } catch (err) {
    console.warn('⚠️  ENS search failed:', err.message);
    return getMockENSDomains(query); // graceful fallback
  }
}

// ============================================================
// UNSTOPPABLE DOMAINS SEARCH
// ============================================================
async function searchUnstoppable(query) {
  const cacheKey = `ud_search_${query}`;
  const cached   = await getCached(cacheKey);
  if (cached) return cached;

  if (!PROVIDERS.unstoppable.apiKey) {
    console.warn('⚠️  No Unstoppable API key — using mock data');
    return getMockUnstoppableDomains(query);
  }

  try {
    const response = await axios.get(
      `${PROVIDERS.unstoppable.baseUrl}/domains`,
      {
        params:  { name: query, perPage: 20 },
        headers: { Authorization: `Bearer ${PROVIDERS.unstoppable.apiKey}` },
        timeout: 8000
      }
    );

    const domains = (response.data?.data || []).map(d =>
      normalizeDomain({
        name:       d.meta?.domain?.split('.')[0],
        tld:        `.${d.meta?.domain?.split('.').pop()}`,
        full_domain: d.meta?.domain,
        status:     d.meta?.owner ? 'owned' : 'available',
        owner:      d.meta?.owner,
        price_usd:  d.meta?.sellPriceUsd || null
      }, PROVIDERS.unstoppable, 'unstoppable_api')
    );

    await setCache(cacheKey, domains, 'unstoppable');
    return domains;

  } catch (err) {
    console.warn('⚠️  Unstoppable search failed:', err.message);
    return getMockUnstoppableDomains(query);
  }
}

// ============================================================
// CHECK SINGLE DOMAIN AVAILABILITY
// ============================================================
async function checkAvailability(fullDomain) {
  const cacheKey = `availability_${fullDomain}`;
  const cached   = await getCached(cacheKey);
  if (cached) return cached;

  const [name, ...tldParts] = fullDomain.split('.');
  const tld = '.' + tldParts.join('.');

  let result = { domain: fullDomain, available: false, price_usd: null, provider: null };

  try {
    if (tld === '.eth') {
      // Check ENS availability via eth_call
      const ensResp = await axios.post(PROVIDERS.ens.baseUrl, {
        query: `{ domains(where: { name: "${fullDomain}" }) { owner { id } expiryDate } }`
      }, { timeout: 5000 });

      const domain = ensResp.data?.data?.domains?.[0];
      const nullAddr = '0x0000000000000000000000000000000000000000';
      result.available = !domain || domain.owner?.id === nullAddr;
      result.provider  = 'ENS';
      result.chain     = 'ethereum';
      result.price_usd = estimateENSPrice(name);
      result.affiliate_url = buildAffiliateUrl(PROVIDERS.ens, name, tld);

    } else if (['.crypto', '.nft', '.wallet', '.x', '.blockchain', '.dao'].includes(tld)) {
      // Unstoppable check
      const udResp = await axios.get(
        `${PROVIDERS.unstoppable.baseUrl}/domains/${fullDomain}`,
        {
          headers: { Authorization: `Bearer ${PROVIDERS.unstoppable.apiKey || ''}` },
          timeout: 5000
        }
      );
      result.available = !udResp.data?.meta?.owner;
      result.provider  = 'Unstoppable Domains';
      result.chain     = 'polygon';
      result.affiliate_url = buildAffiliateUrl(PROVIDERS.unstoppable, name, tld);
    }

  } catch (err) {
    // 404 from Unstoppable = domain not registered = available
    if (err.response?.status === 404) {
      result.available    = true;
      result.provider     = 'Unstoppable Domains';
      result.affiliate_url = buildAffiliateUrl(PROVIDERS.unstoppable, name, tld);
    } else {
      console.warn('Availability check failed:', err.message);
    }
  }

  await setCache(cacheKey, result, 'availability', 60); // cache for 1 min only
  return result;
}

// ============================================================
// TRENDING DOMAINS (from DB + trending keywords)
// ============================================================
async function getTrendingDomains(limit = 20) {
  // Ensure limit is a safe integer — mysql2 LIMIT ? placeholders are
  // unreliable across MySQL versions; direct interpolation is safer here.
  const safeLimit     = Math.max(1, parseInt(limit) || 20);
  const halfLimit     = Math.max(1, Math.floor(safeLimit / 2));
  const cacheKey      = `trending_domains_${safeLimit}`;
  const cached        = await getCached(cacheKey);
  if (cached) return cached;

  try {
    // NOTE: LIMIT is interpolated directly (not a ? param) to avoid
    // "Incorrect arguments to mysqld_stmt_execute" on some MySQL versions.
    const [ownedDomains] = await db.execute(
      `SELECT d.*, u.username as lister_name
       FROM domains d
       LEFT JOIN users u ON d.listed_by = u.id
       WHERE d.status IN ('listed', 'available')
       ORDER BY d.score DESC, d.view_count DESC
       LIMIT ${halfLimit}`
    );

    // Combine with mock/API trending data
    const trending = [
      ...ownedDomains.map(d => ({ ...d, source: 'platform_inventory' })),
      ...getMockTrendingDomains(Math.ceil(safeLimit / 2))
    ];

    await setCache(cacheKey, trending, 'trending', 120); // 2-min cache
    return trending;

  } catch (err) {
    console.warn('Trending domains fetch failed:', err.message);
    return getMockTrendingDomains(safeLimit);
  }
}

// ============================================================
// AGGREGATE SEARCH (searches all providers in parallel)
// ============================================================
async function aggregateSearch(query, options = {}) {
  const { providers = ['ens', 'unstoppable'], limit = 20 } = options;

  // Run all provider searches simultaneously using Promise.allSettled
  // (allSettled doesn't throw even if one provider fails)
  const promises = [];
  if (providers.includes('ens'))          promises.push(searchENS(query));
  if (providers.includes('unstoppable'))  promises.push(searchUnstoppable(query));

  const results     = await Promise.allSettled(promises);
  const allDomains  = [];

  results.forEach(r => {
    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
      allDomains.push(...r.value);
    }
  });

  // Remove duplicates by full_domain
  const seen   = new Set();
  const unique = allDomains.filter(d => {
    const key = d.full_domain || d.name;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort by score (highest first)
  unique.sort((a, b) => (b.score || 0) - (a.score || 0));

  return unique.slice(0, limit);
}

// ============================================================
// HELPER: Estimate ENS domain price (rough formula)
// ============================================================
function estimateENSPrice(name) {
  const len = name.length;
  if (len <= 3) return 640;   // 3-char names: ~$640/year
  if (len === 4) return 160;  // 4-char names: ~$160/year
  return 5;                    // 5+ char names: ~$5/year
}

// ============================================================
// MOCK DATA FALLBACKS
// Used when APIs are not configured or fail
// These make the app usable even without API keys
// ============================================================
function getMockENSDomains(query) {
  const prefixes = [query, `${query}fi`, `${query}dao`, `${query}x`, `get${query}`];
  return prefixes.map((name, i) => normalizeDomain({
    name,
    tld:        '.eth',
    full_domain: `${name}.eth`,
    status:     i % 3 === 0 ? 'owned' : 'available',
    price_usd:  estimateENSPrice(name),
    score:      Math.floor(60 + Math.random() * 40)
  }, PROVIDERS.ens, 'mock'));
}

function getMockUnstoppableDomains(query) {
  const tlds = ['.crypto', '.nft', '.wallet', '.x'];
  return tlds.map(tld => normalizeDomain({
    name:       query,
    tld,
    full_domain: `${query}${tld}`,
    status:     Math.random() > 0.5 ? 'available' : 'owned',
    price_usd:  Math.floor(20 + Math.random() * 200),
    score:      Math.floor(50 + Math.random() * 50)
  }, PROVIDERS.unstoppable, 'mock'));
}

function getMockTrendingDomains(count) {
  const names = ['aiagent','defiking','solarpunk','metaverse','zkproof',
                 'eigenfi','eigenai','pepedao','blastfi','hyperfi'];
  const tlds  = ['.eth', '.sol', '.crypto', '.nft'];
  return Array.from({ length: count }, (_, i) => {
    const name = names[i % names.length];
    const tld  = tlds[i % tlds.length];
    return {
      name, tld,
      full_domain:  `${name}${tld}`,
      provider:     ['ENS', 'Bonfida', 'Unstoppable'][i % 3],
      chain:        ['ethereum', 'solana', 'polygon'][i % 3],
      status:       'available',
      price_usd:    Math.floor(50 + Math.random() * 500),
      score:        Math.floor(70 + Math.random() * 30),
      view_count:   Math.floor(100 + Math.random() * 2000),
      mode:         'affiliate',
      source:       'mock_trending'
    };
  });
}

module.exports = {
  aggregateSearch,
  searchENS,
  searchUnstoppable,
  checkAvailability,
  getTrendingDomains,
  PROVIDERS
};