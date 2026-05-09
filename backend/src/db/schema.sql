-- ============================================================
-- DomainFI — MySQL Database Schema
-- Tech Stack: MySQL 8.0 (via MySQL Workbench / MySQL Shell)
-- Run this entire file inside MySQL Workbench or MySQL Shell
-- Command: source /path/to/schema.sql;
-- ============================================================

-- Step 1: Create and select the database
CREATE DATABASE IF NOT EXISTS domainfi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE domainfi;

-- ============================================================
-- TABLE: users
-- Stores all registered users (wallet-connected or email)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  wallet_address VARCHAR(100) UNIQUE,           -- ETH/Solana wallet address
  username      VARCHAR(60) UNIQUE,
  email         VARCHAR(120) UNIQUE,
  avatar_url    TEXT,
  bio           TEXT,
  role          ENUM('user','admin') DEFAULT 'user',
  is_flagged    BOOLEAN DEFAULT FALSE,           -- Admin can flag suspicious users
  total_spent   DECIMAL(18,6) DEFAULT 0,
  total_earned  DECIMAL(18,6) DEFAULT 0,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: domains
-- Core domain inventory — includes both owned + listed domains
-- ============================================================
CREATE TABLE IF NOT EXISTS domains (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(255) NOT NULL,           -- e.g. "vitalik.eth"
  tld           VARCHAR(50) NOT NULL,            -- e.g. ".eth", ".sol", ".nft"
  full_domain   VARCHAR(310) GENERATED ALWAYS AS (CONCAT(name, tld)) STORED,
  provider      VARCHAR(100),                    -- ENS, Unstoppable, Bonfida, etc.
  status        ENUM('available','owned','listed','sold','pending','expired') DEFAULT 'available',
  owner_address VARCHAR(100),                    -- on-chain owner wallet
  listed_by     INT,                             -- FK -> users.id (platform lister)
  list_price    DECIMAL(18,6),                   -- price in USD or native token
  purchase_price DECIMAL(18,6),                 -- what platform paid
  profit_margin  DECIMAL(18,6) GENERATED ALWAYS AS (list_price - purchase_price) STORED,
  score         DECIMAL(5,2) DEFAULT 0,          -- AI scoring 0-100
  category      VARCHAR(100),                    -- DeFi, Gaming, AI, Meme, etc.
  keywords      JSON,                            -- ["defi","swap","finance"]
  metadata      JSON,                            -- extra chain-specific data
  is_featured   BOOLEAN DEFAULT FALSE,
  view_count    INT DEFAULT 0,
  source_mode   ENUM('affiliate','smart_purchase','inventory') DEFAULT 'affiliate',
  affiliate_url TEXT,                            -- redirect URL for affiliate mode
  tx_hash       VARCHAR(100),                    -- on-chain purchase tx
  chain         VARCHAR(50) DEFAULT 'ethereum',  -- ethereum, solana, polygon, etc.
  expires_at    TIMESTAMP NULL,
  listed_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  sold_at       TIMESTAMP NULL,
  FOREIGN KEY (listed_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: domain_transactions
-- Records every buy/sell/arbitrage transaction
-- ============================================================
CREATE TABLE IF NOT EXISTS domain_transactions (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  domain_id     INT NOT NULL,
  user_id       INT,
  tx_type       ENUM('purchase','sale','arbitrage','relist','affiliate_redirect','auto_buy') NOT NULL,
  amount        DECIMAL(18,6),
  currency      VARCHAR(20) DEFAULT 'USD',
  profit        DECIMAL(18,6),                   -- calculated profit for platform
  status        ENUM('pending','completed','failed','cancelled') DEFAULT 'pending',
  execution_mode ENUM('affiliate','smart_purchase','inventory') DEFAULT 'affiliate',
  source_api    VARCHAR(100),                    -- which API was used
  tx_hash       VARCHAR(100),                    -- blockchain tx hash if on-chain
  error_message TEXT,                            -- if failed, why
  metadata      JSON,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (domain_id) REFERENCES domains(id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: ai_domain_suggestions
-- Stores AI-generated domain ideas per session/user
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_domain_suggestions (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT,
  prompt        TEXT NOT NULL,                   -- what the user typed
  category      VARCHAR(100),
  suggestions   JSON NOT NULL,                   -- array of suggested domains
  model_used    VARCHAR(50) DEFAULT 'claude-sonnet', 
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: domain_scores
-- AI scoring history for domains
-- ============================================================
CREATE TABLE IF NOT EXISTS domain_scores (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  domain_name   VARCHAR(310) NOT NULL,
  length_score  DECIMAL(4,2),                    -- shorter = higher
  keyword_score DECIMAL(4,2),                    -- keyword relevance
  trend_score   DECIMAL(4,2),                    -- current trend alignment
  rarity_score  DECIMAL(4,2),                    -- how rare/unique
  sales_score   DECIMAL(4,2),                    -- historical sales data
  total_score   DECIMAL(5,2),                    -- weighted total 0-100
  estimated_value DECIMAL(18,2),                 -- USD value estimate
  analysis      TEXT,                            -- AI explanation text
  scored_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: trending_keywords
-- Platform-tracked keywords for domain sniping
-- ============================================================
CREATE TABLE IF NOT EXISTS trending_keywords (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  keyword       VARCHAR(100) NOT NULL UNIQUE,
  category      VARCHAR(100),                    -- AI, DeFi, Gaming, Meme, etc.
  trend_score   DECIMAL(5,2) DEFAULT 0,
  search_volume INT DEFAULT 0,
  domain_count  INT DEFAULT 0,                   -- how many domains use this keyword
  is_active     BOOLEAN DEFAULT TRUE,
  last_updated  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: sniper_alerts
-- Domain Sniper: newly detected high-value opportunities
-- ============================================================
CREATE TABLE IF NOT EXISTS sniper_alerts (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  domain_name   VARCHAR(310) NOT NULL,
  alert_type    ENUM('new_mint','price_drop','expiring','trending','whale_activity') NOT NULL,
  urgency       ENUM('low','medium','high','critical') DEFAULT 'medium',
  score         DECIMAL(5,2),
  estimated_value DECIMAL(18,2),
  provider      VARCHAR(100),
  is_read       BOOLEAN DEFAULT FALSE,
  is_actioned   BOOLEAN DEFAULT FALSE,
  auto_buy_triggered BOOLEAN DEFAULT FALSE,
  metadata      JSON,
  detected_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: arbitrage_jobs
-- Tracks automated arbitrage execution jobs
-- ============================================================
CREATE TABLE IF NOT EXISTS arbitrage_jobs (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  domain_name   VARCHAR(310) NOT NULL,
  buy_price     DECIMAL(18,6),
  sell_price    DECIMAL(18,6),
  expected_profit DECIMAL(18,6),
  actual_profit   DECIMAL(18,6),
  status        ENUM('queued','running','completed','failed','cancelled') DEFAULT 'queued',
  buy_provider  VARCHAR(100),
  sell_provider VARCHAR(100),
  triggered_by  ENUM('manual','auto','sniper') DEFAULT 'manual',
  user_id       INT,                             -- who triggered if manual
  buy_tx_hash   VARCHAR(100),
  sell_tx_hash  VARCHAR(100),
  error_log     TEXT,
  started_at    TIMESTAMP NULL,
  completed_at  TIMESTAMP NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: watchlist
-- Users bookmarking domains for monitoring
-- ============================================================
CREATE TABLE IF NOT EXISTS watchlist (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  domain_name   VARCHAR(310) NOT NULL,
  notes         TEXT,
  notify_on_sale BOOLEAN DEFAULT TRUE,
  notify_on_price_drop BOOLEAN DEFAULT TRUE,
  added_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_watch (user_id, domain_name),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================================================
-- TABLE: api_cache
-- Caches API responses to avoid rate-limiting & improve speed
-- ============================================================
CREATE TABLE IF NOT EXISTS api_cache (
  cache_key     VARCHAR(255) PRIMARY KEY,
  response_data JSON NOT NULL,
  source_api    VARCHAR(100),
  expires_at    TIMESTAMP NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: platform_stats
-- Aggregated daily platform statistics
-- ============================================================
CREATE TABLE IF NOT EXISTS platform_stats (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  stat_date     DATE NOT NULL UNIQUE,
  total_searches INT DEFAULT 0,
  total_purchases INT DEFAULT 0,
  total_revenue  DECIMAL(18,6) DEFAULT 0,
  total_profit   DECIMAL(18,6) DEFAULT 0,
  domains_listed INT DEFAULT 0,
  arbitrage_wins INT DEFAULT 0,
  arbitrage_fails INT DEFAULT 0,
  active_users   INT DEFAULT 0,
  new_users      INT DEFAULT 0
);

-- ============================================================
-- TABLE: admin_settings
-- Key-value store for admin configurable settings
-- ============================================================
CREATE TABLE IF NOT EXISTS admin_settings (
  setting_key   VARCHAR(100) PRIMARY KEY,
  setting_value TEXT,
  description   TEXT,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================
-- SEED DATA: Default admin settings
-- ============================================================
INSERT INTO admin_settings (setting_key, setting_value, description) VALUES
('auto_buy_enabled', 'false', 'Enable/disable the auto-buy arbitrage feature globally'),
('max_auto_buy_price', '500', 'Maximum price (USD) for auto-buy in arbitrage mode'),
('affiliate_mode_default', 'true', 'Default to affiliate mode for new domain listings'),
('scoring_weight_length', '25', 'Weight for length in scoring algorithm (0-100)'),
('scoring_weight_keyword', '30', 'Weight for keyword relevance'),
('scoring_weight_trend', '25', 'Weight for trend alignment'),
('scoring_weight_rarity', '20', 'Weight for rarity/uniqueness'),
('sniper_check_interval', '300', 'How often in seconds the sniper checks for opportunities'),
('platform_fee_percent', '5', 'Platform fee percentage on transactions'),
('admin_wallet', '', 'Admin wallet address for receiving fees'),
('telegram_bot_token', '', 'Telegram bot token for notifications'),
('discord_webhook_url', '', 'Discord webhook URL for admin alerts');

-- ============================================================
-- SEED DATA: Trending keywords to start with
-- ============================================================
INSERT INTO trending_keywords (keyword, category, trend_score, search_volume) VALUES
('defi', 'Finance', 95.0, 850000),
('ai', 'Technology', 98.0, 2000000),
('nft', 'Web3', 88.0, 700000),
('dao', 'Governance', 82.0, 400000),
('meme', 'Culture', 85.0, 500000),
('pepe', 'Meme', 78.0, 350000),
('swap', 'Finance', 80.0, 450000),
('chain', 'Infrastructure', 75.0, 380000),
('pay', 'Finance', 77.0, 420000),
('x', 'Brand', 90.0, 900000),
('sol', 'Solana', 88.0, 600000),
('eth', 'Ethereum', 92.0, 780000),
('meta', 'Metaverse', 70.0, 320000),
('agent', 'AI', 95.0, 750000),
('gpt', 'AI', 88.0, 550000);

-- ============================================================
-- SEED DATA: Default admin user
-- (wallet_address will be set on first admin login)
-- ============================================================
INSERT INTO users (username, email, role) VALUES
('domainfi_admin', 'admin@domainfi.io', 'admin');

-- ============================================================
-- INDEXES for performance
-- ============================================================
CREATE INDEX idx_domains_status ON domains(status);
CREATE INDEX idx_domains_score ON domains(score DESC);
CREATE INDEX idx_domains_tld ON domains(tld);
CREATE INDEX idx_domains_chain ON domains(chain);
CREATE INDEX idx_transactions_user ON domain_transactions(user_id);
CREATE INDEX idx_transactions_domain ON domain_transactions(domain_id);
CREATE INDEX idx_sniper_urgency ON sniper_alerts(urgency, is_read);
CREATE INDEX idx_cache_expiry ON api_cache(expires_at);
CREATE INDEX idx_trending_score ON trending_keywords(trend_score DESC);

SELECT 'DomainFI database schema created successfully! ✅' AS message;
