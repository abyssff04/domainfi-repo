'use client';
// ============================================================
// FILE: frontend/app/search/page.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Full domain search page. Users can search across
//          all providers, filter by TLD/chain, and get scores.
//          MOBILE: Filters hidden behind bottom sheet.
//          DESKTOP: Filters in left panel.
// ============================================================

import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, SlidersHorizontal, X, Loader2, CheckCircle2,
         XCircle, AlertCircle, Bot, TrendingUp, Clock, Filter } from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import DomainCard from '@/components/domain/DomainCard';
import { domainAPI, aiAPI } from '@/lib/api';
import useStore from '@/lib/store';

// ── Available TLDs for filtering ─────────────────────────────
const TLD_FILTERS = [
  { value: 'all',        label: 'All' },
  { value: '.eth',       label: '.eth' },
  { value: '.sol',       label: '.sol' },
  { value: '.crypto',    label: '.crypto' },
  { value: '.nft',       label: '.nft' },
  { value: '.wallet',    label: '.wallet' },
  { value: '.x',         label: '.x' },
  { value: '.blockchain', label: '.blockchain' },
  { value: '.dao',       label: '.dao' },
];

// ── Score range filter ───────────────────────────────────────
const SCORE_RANGES = [
  { value: 'all', label: 'Any Score' },
  { value: '80',  label: 'A (80-100)' },
  { value: '60',  label: 'B-C (60-79)' },
  { value: '0',   label: 'D+ (Below 60)' },
];

// ── Filter panel (used for both desktop sidebar and mobile sheet) ──
function FilterPanel({ filters, setFilters, onClose }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-text-primary">Filters</h3>
        {onClose && (
          <button onClick={onClose} className="text-text-muted hover:text-text-primary">
            <X size={18} />
          </button>
        )}
      </div>

      {/* TLD Filter */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-text-muted mb-2">TLD</p>
        <div className="flex flex-wrap gap-1.5">
          {TLD_FILTERS.map(tld => (
            <button
              key={tld.value}
              onClick={() => setFilters(f => ({ ...f, tld: tld.value }))}
              className={`tld-pill ${filters.tld === tld.value ? 'active' : ''}`}
            >
              {tld.label}
            </button>
          ))}
        </div>
      </div>

      {/* Score Range */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-text-muted mb-2">Min Score</p>
        <div className="space-y-1.5">
          {SCORE_RANGES.map(range => (
            <button
              key={range.value}
              onClick={() => setFilters(f => ({ ...f, minScore: range.value }))}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all
                          ${filters.minScore === range.value
                            ? 'bg-primary/10 text-primary'
                            : 'text-text-secondary hover:bg-background-hover'}`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {/* Status */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-text-muted mb-2">Status</p>
        <div className="space-y-1.5">
          {['all', 'available', 'owned'].map(s => (
            <button
              key={s}
              onClick={() => setFilters(f => ({ ...f, status: s }))}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm capitalize transition-all
                          ${filters.status === s
                            ? 'bg-primary/10 text-primary'
                            : 'text-text-secondary hover:bg-background-hover'}`}
            >
              {s === 'all' ? 'All Status' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Sort */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-text-muted mb-2">Sort By</p>
        <div className="space-y-1.5">
          {[
            { value: 'score',   label: 'Highest Score' },
            { value: 'price',   label: 'Lowest Price'  },
            { value: 'recent',  label: 'Most Recent'   },
          ].map(opt => (
            <button
              key={opt.value}
              onClick={() => setFilters(f => ({ ...f, sort: opt.value }))}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all
                          ${filters.sort === opt.value
                            ? 'bg-primary/10 text-primary'
                            : 'text-text-secondary hover:bg-background-hover'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clear filters */}
      <button
        onClick={() => setFilters({ tld: 'all', minScore: 'all', status: 'all', sort: 'score' })}
        className="btn-ghost w-full text-center text-xs"
      >
        Clear All Filters
      </button>
    </div>
  );
}

// ── Availability indicator ───────────────────────────────────
function AvailabilityBadge({ available }) {
  if (available === null || available === undefined) return null;
  return available ? (
    <span className="flex items-center gap-1 text-primary text-xs font-mono">
      <CheckCircle2 size={12} /> Available
    </span>
  ) : (
    <span className="flex items-center gap-1 text-danger text-xs font-mono">
      <XCircle size={12} /> Taken
    </span>
  );
}

// ============================================================
// SEARCH PAGE
// ============================================================
export default function SearchPage() {
  const searchParams = useSearchParams();
  const router       = useRouter();
  const { openBottomSheet, isBottomSheetOpen, closeBottomSheet } = useStore();

  const [query,   setQuery]   = useState(searchParams.get('q') || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const [filters, setFilters] = useState({
    tld: 'all', minScore: 'all', status: 'all', sort: 'score'
  });
  const [availability, setAvailability] = useState(null);
  const [scoreData,    setScoreData]    = useState(null);
  const [scoreLoading, setScoreLoading] = useState(false);

  const inputRef = useRef(null);

  // Run search from URL param on mount
  useEffect(() => {
    const q = searchParams.get('q');
    if (q) { setQuery(q); runSearch(q); }
    inputRef.current?.focus();
  }, []);

  // ── Run search ───────────────────────────────────────────────
  const runSearch = async (q = query) => {
    if (!q.trim() || q.trim().length < 2) return;

    setLoading(true);
    setError(null);
    setAvailability(null);
    setScoreData(null);

    // Update URL
    router.push(`/search?q=${encodeURIComponent(q)}`, { scroll: false });

    try {
      const [searchResults, avail] = await Promise.allSettled([
        domainAPI.search(q, { limit: 30 }),
        // If query looks like a full domain (has dot), check availability
        q.includes('.') ? domainAPI.checkAvailability(q) : Promise.resolve(null)
      ]);

      if (searchResults.status === 'fulfilled') {
        setResults(searchResults.value?.results || []);
      } else {
        setError('Search failed. Check your backend connection.');
      }

      if (avail.status === 'fulfilled' && avail.value) {
        setAvailability(avail.value);
      }

      // Score the exact domain if entered
      if (q.includes('.')) {
        setScoreLoading(true);
        domainAPI.score(q)
          .then(data => setScoreData(data))
          .catch(() => {})
          .finally(() => setScoreLoading(false));
      }

    } catch (err) {
      setError(err.message || 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Apply filters to results ─────────────────────────────────
  const filteredResults = results.filter(d => {
    if (filters.tld !== 'all' && d.tld !== filters.tld) return false;
    if (filters.status !== 'all' && d.status !== filters.status) return false;
    if (filters.minScore !== 'all') {
      const min = parseInt(filters.minScore);
      if ((d.score || 0) < min) return false;
    }
    return true;
  }).sort((a, b) => {
    if (filters.sort === 'score') return (b.score || 0) - (a.score || 0);
    if (filters.sort === 'price') return (a.price_usd || 999999) - (b.price_usd || 999999);
    return 0;
  });

  return (
    <AppShell>
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Domain Search</h1>
          <p className="page-subtitle">Search across ENS, Unstoppable Domains, Bonfida, and more</p>
        </div>
      </div>

      {/* Search bar */}
      <div className="mb-6">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2
                                          text-text-muted pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch()}
              placeholder="Search domains or enter exact name (e.g. defi.eth)"
              className="input-search"
            />
            {query && (
              <button
                onClick={() => { setQuery(''); setResults([]); inputRef.current?.focus(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted
                           hover:text-text-primary transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Search button */}
          <button onClick={() => runSearch()} disabled={loading} className="btn-primary px-6">
            {loading
              ? <Loader2 size={16} className="animate-spin" />
              : <Search size={16} />
            }
          </button>

          {/* Mobile: filter button */}
          <button
            onClick={() => openBottomSheet('filters')}
            className="lg:hidden btn-outline px-3"
          >
            <Filter size={16} />
          </button>
        </div>

        {/* Quick suggestions */}
        <div className="flex flex-wrap gap-2 mt-3">
          {['defi', 'aiagent', 'solana', 'pepe', 'zkproof', 'web3pay'].map(s => (
            <button
              key={s}
              onClick={() => { setQuery(s); runSearch(s); }}
              className="text-xs px-3 py-1 rounded-full bg-background-panel
                         border border-background-border text-text-muted
                         hover:border-primary/30 hover:text-primary transition-all"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Main layout: filters (desktop left) + results */}
      <div className="flex gap-6">

        {/* Desktop Filter Sidebar */}
        <div className="hidden lg:block w-52 flex-shrink-0">
          <div className="card sticky top-20">
            <FilterPanel filters={filters} setFilters={setFilters} />
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 min-w-0">

          {/* Exact domain check result */}
          {availability && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`card mb-4 flex items-center justify-between gap-4
                          ${availability.available
                            ? 'border-primary/30 bg-primary/5'
                            : 'border-text-muted/20'}`}
            >
              <div>
                <p className="font-mono font-bold text-text-primary">{query}</p>
                <AvailabilityBadge available={availability.available} />
              </div>
              {availability.available && availability.affiliate_url && (
                <a
                  href={availability.affiliate_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary text-xs flex-shrink-0"
                >
                  Register Now
                </a>
              )}
              {scoreLoading && (
                <Loader2 size={14} className="animate-spin text-text-muted" />
              )}
              {scoreData && (
                <div className="text-right">
                  <p className="text-xs text-text-muted">Est. Value</p>
                  <p className="font-mono font-bold text-primary">
                    ${scoreData.estimated_value?.toLocaleString() || '—'}
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* Error state */}
          {error && (
            <div className="alert-danger mb-4">
              <AlertCircle size={16} />
              <p>{error}</p>
            </div>
          )}

          {/* Results count */}
          {!loading && results.length > 0 && (
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-text-muted font-mono">
                {filteredResults.length} domains found
                {filteredResults.length !== results.length && ` (filtered from ${results.length})`}
              </p>
              <span className="text-xs text-text-muted font-mono">
                Sorted by: {filters.sort}
              </span>
            </div>
          )}

          {/* Loading skeletons */}
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="skeleton h-40 rounded-xl" />
              ))}
            </div>
          )}

          {/* Results grid */}
          {!loading && filteredResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredResults.map((domain, i) => (
                <motion.div
                  key={domain.full_domain || domain.name || i}
                  className="stagger-item"
                  style={{ animationDelay: `${i * 0.04}s` }}
                >
                  <DomainCard domain={domain} />
                </motion.div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && results.length === 0 && query && (
            <div className="text-center py-16">
              <Search size={32} className="text-text-muted mx-auto mb-3" />
              <p className="text-text-muted text-sm">No results for "{query}"</p>
              <p className="text-text-muted text-xs mt-1">
                Try a shorter term or different TLD
              </p>
            </div>
          )}

          {/* Initial state */}
          {!loading && !error && results.length === 0 && !query && (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20
                              flex items-center justify-center mx-auto mb-4">
                <Search size={28} className="text-primary" />
              </div>
              <p className="text-text-primary font-semibold mb-2">Search Web3 Domains</p>
              <p className="text-text-muted text-sm">
                Enter a keyword, concept, or exact domain name to get started
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet for Filters */}
      <AnimatePresence>
        {isBottomSheetOpen && (
          <>
            <motion.div
              className="drawer-overlay lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeBottomSheet}
            />
            <motion.div
              className="bottom-sheet lg:hidden"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
            >
              {/* Handle bar */}
              <div className="w-10 h-1 bg-background-border rounded-full mx-auto mb-4" />
              <FilterPanel filters={filters} setFilters={setFilters} onClose={closeBottomSheet} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
