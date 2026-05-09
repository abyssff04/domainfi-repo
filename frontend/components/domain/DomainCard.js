'use client';
// ============================================================
// FILE: frontend/components/domain/DomainCard.js
// Tech Stack: Next.js + React + Tailwind + Framer Motion
// PURPOSE: The core domain listing card used throughout the app.
//          Shows domain name, score, price, status, and actions.
//          Supports all 3 execution modes.
// ============================================================

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ExternalLink, Star, StarOff, Zap, ShoppingCart, TrendingUp,
  Shield, Clock, Eye, BarChart2, ChevronRight
} from 'lucide-react';
import { arbitrageAPI, userAPI } from '@/lib/api';
import useStore from '@/lib/store';

// ── Score color helper ───────────────────────────────────────
function getScoreColor(score) {
  if (score >= 80) return 'text-primary';
  if (score >= 65) return 'text-info';
  if (score >= 50) return 'text-warning';
  return 'text-text-muted';
}

function getScoreGrade(score) {
  if (score >= 90) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}

// ── Chain badge helper ───────────────────────────────────────
function ChainBadge({ chain }) {
  const config = {
    ethereum: { label: 'ETH',  color: 'badge-blue' },
    solana:   { label: 'SOL',  color: 'badge-purple' },
    polygon:  { label: 'POLY', color: 'badge-purple' },
    bnb:      { label: 'BNB',  color: 'badge-yellow' },
  };
  const c = config[chain?.toLowerCase()] || { label: chain?.toUpperCase() || '?', color: 'badge-gray' };
  return <span className={`badge ${c.color} text-[10px]`}>{c.label}</span>;
}

// ── Mode badge ───────────────────────────────────────────────
function ModeBadge({ mode }) {
  const modes = {
    affiliate:      { label: 'Affiliate',  color: 'badge-blue' },
    smart_purchase: { label: 'Smart Buy',  color: 'badge-green' },
    inventory:      { label: 'In Stock',   color: 'badge-yellow' },
  };
  const m = modes[mode] || { label: mode, color: 'badge-gray' };
  return <span className={`badge ${m.color} text-[10px]`}>{m.label}</span>;
}

// ============================================================
// MAIN DOMAIN CARD
// ============================================================
export default function DomainCard({
  domain,
  showScore   = true,
  showActions = true,
  onSelect,
  className   = '',
}) {
  const [loading,    setLoading]    = useState(false);
  const [watched,    setWatched]    = useState(false);
  const { addNotification, isLoggedIn, watchlist } = useStore();

  const isWatched = watchlist.includes(domain.full_domain || domain.name);

  // ── Handle buy/redirect ──────────────────────────────────────
  const handleBuy = async (e) => {
    e.stopPropagation();
    setLoading(true);

    try {
      const result = await arbitrageAPI.execute({
        domainName:   domain.full_domain || domain.name,
        mode:         domain.mode || domain.source_mode || 'affiliate',
        affiliateUrl: domain.affiliate_url,
        domainId:     domain.id,
      });

      if (result.mode === 'affiliate' && result.affiliate_url) {
        // Open affiliate link in new tab
        window.open(result.affiliate_url, '_blank', 'noopener,noreferrer');
        addNotification({ type: 'info', message: `Opening ${domain.full_domain} on provider...` });
      } else if (result.success) {
        addNotification({
          type:    'success',
          title:   'Domain Secured!',
          message: result.message || `${domain.full_domain} purchased successfully.`
        });
      } else {
        addNotification({ type: 'warning', message: result.message || 'Purchase failed.' });
        if (result.fallback) window.open(result.fallback, '_blank');
      }

    } catch (err) {
      addNotification({
        type:    'error',
        message: 'Action failed. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // ── Handle watchlist ─────────────────────────────────────────
  const handleWatch = async (e) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      addNotification({ type: 'warning', message: 'Connect your wallet to use watchlist.' });
      return;
    }

    try {
      if (isWatched) {
        await userAPI.removeFromWatchlist(domain.full_domain);
        addNotification({ type: 'info', message: `Removed ${domain.full_domain} from watchlist.` });
      } else {
        await userAPI.addToWatchlist(domain.full_domain);
        addNotification({ type: 'success', message: `${domain.full_domain} added to watchlist.` });
      }
    } catch (_) {
      addNotification({ type: 'error', message: 'Watchlist update failed.' });
    }
  };

  const score     = domain.score     || 0;
  const price     = domain.price_usd || domain.list_price || null;
  const name      = domain.name      || domain.full_domain?.split('.')[0] || '';
  const tld       = domain.tld       || (domain.full_domain?.includes('.') ? '.' + domain.full_domain.split('.').slice(1).join('.') : '');
  const status    = domain.status    || 'available';
  const mode      = domain.mode || domain.source_mode || 'affiliate';

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      onClick={() => onSelect?.(domain)}
      className={`domain-card group relative overflow-hidden ${className}
                  ${onSelect ? 'cursor-pointer' : ''}`}
    >
      {/* Subtle glow on hover */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100
                      transition-opacity duration-300 pointer-events-none"
           style={{ background: 'radial-gradient(ellipse at top, rgba(0,255,136,0.04) 0%, transparent 70%)' }}
      />

      {/* Header row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {/* Domain name */}
          <h3 className="font-display font-bold text-base text-text-primary truncate">
            <span className="text-text-primary">{name}</span>
            <span className="text-primary">{tld}</span>
          </h3>

          {/* Badges row */}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <ChainBadge chain={domain.chain} />
            <ModeBadge  mode={mode} />
            {domain.is_featured && (
              <span className="badge badge-yellow text-[10px]">Featured</span>
            )}
            {domain.provider && (
              <span className="text-[10px] text-text-muted font-mono">
                {domain.provider}
              </span>
            )}
          </div>
        </div>

        {/* Score circle */}
        {showScore && score > 0 && (
          <div className="flex flex-col items-center flex-shrink-0">
            <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center
                             ${score >= 80 ? 'border-primary/50 bg-primary/10' :
                               score >= 65 ? 'border-info/50   bg-info/10'   :
                               score >= 50 ? 'border-warning/50 bg-warning/10' :
                                             'border-border bg-background-hover'}`}>
              <span className={`text-sm font-bold font-mono ${getScoreColor(score)}`}>
                {getScoreGrade(score)}
              </span>
            </div>
            <span className="text-[10px] text-text-muted mt-0.5 font-mono">{score}</span>
          </div>
        )}
      </div>

      {/* Score bar */}
      {showScore && score > 0 && (
        <div className="score-bar mt-3">
          <motion.div
            className="score-bar-fill"
            initial={{ width: 0 }}
            animate={{ width: `${score}%` }}
            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.1 }}
          />
        </div>
      )}

      {/* Stats row */}
      <div className="flex items-center gap-4 mt-3 text-xs text-text-muted">
        {domain.view_count > 0 && (
          <span className="flex items-center gap-1">
            <Eye size={11} /> {domain.view_count.toLocaleString()}
          </span>
        )}
        {domain.expires_at && (
          <span className="flex items-center gap-1">
            <Clock size={11} />
            {new Date(domain.expires_at).toLocaleDateString()}
          </span>
        )}
        {status === 'available' && (
          <span className="flex items-center gap-1 text-primary">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse inline-block" />
            Available
          </span>
        )}
        {status === 'owned' && (
          <span className="text-text-muted">Taken</span>
        )}
      </div>

      {/* Price + Actions */}
      {showActions && (
        <div className="flex items-center justify-between mt-4 pt-3
                        border-t border-background-border">
          {/* Price */}
          <div>
            {price ? (
              <>
                <span className="text-primary font-mono font-bold text-base">
                  ${Number(price).toLocaleString()}
                </span>
                <span className="text-text-muted text-xs ml-1 font-mono">/yr</span>
              </>
            ) : (
              <span className="text-text-muted text-sm">
                {status === 'owned' ? 'Not for sale' : 'Market price'}
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {/* Watchlist */}
            <button
              onClick={handleWatch}
              className={`p-1.5 rounded-lg transition-all duration-200
                          ${isWatched
                            ? 'text-warning bg-warning/10'
                            : 'text-text-muted hover:text-warning hover:bg-warning/10'}`}
              title={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
            >
              {isWatched ? <Star size={14} fill="currentColor" /> : <StarOff size={14} />}
            </button>

            {/* Buy / Redirect button */}
            {status !== 'owned' && (
              <button
                onClick={handleBuy}
                disabled={loading}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg
                            text-xs font-mono font-bold uppercase tracking-wider
                            transition-all duration-200 active:scale-95
                            ${mode === 'inventory'
                              ? 'bg-primary text-background hover:bg-primary/90 hover:shadow-green-sm'
                              : 'btn-outline py-1.5 px-3 text-xs'
                            }
                            ${loading ? 'opacity-70 cursor-wait' : ''}`}
              >
                {loading ? (
                  <span className="w-3 h-3 rounded-full border-2
                                   border-current border-t-transparent animate-spin" />
                ) : mode === 'inventory' ? (
                  <><ShoppingCart size={11} /> Buy</>
                ) : mode === 'smart_purchase' ? (
                  <><Zap size={11} /> Smart Buy</>
                ) : (
                  <><ExternalLink size={11} /> Get</>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
