'use client';
// ============================================================
// FILE: frontend/app/marketplace/page.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Public domain marketplace — shows all platform-owned
//          and listed domains available for purchase.
// ============================================================

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Globe, SlidersHorizontal, Search, ArrowUpDown,
  Sparkles, TrendingUp, DollarSign, Filter
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import DomainCard from '@/components/domain/DomainCard';
import { domainAPI } from '@/lib/api';
import useStore from '@/lib/store';
import { AnimatePresence } from 'framer-motion';

const SORT_OPTIONS = [
  { value: 'score',    label: 'Best Score'    },
  { value: 'price',    label: 'Lowest Price'  },
  { value: 'listed_at', label: 'Newest First' },
  { value: 'view_count', label: 'Most Viewed' },
];

export default function MarketplacePage() {
  const { openBottomSheet, isBottomSheetOpen, closeBottomSheet } = useStore();
  const [search,  setSearch]  = useState('');
  const [sort,    setSort]    = useState('score');
  const [page,    setPage]    = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['marketplace-inventory', sort, page],
    queryFn:  () => domainAPI.inventory({ sort, page, limit: 24, order: 'DESC' }),
    staleTime: 60000,
  });

  const domains = data?.domains || [];
  const total   = data?.total   || 0;

  // Client-side search filter
  const filtered = search
    ? domains.filter(d => (d.full_domain || '').toLowerCase().includes(search.toLowerCase()))
    : domains;

  return (
    <AppShell>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Globe size={24} className="text-primary" />
            Marketplace
          </h1>
          <p className="page-subtitle">Premium Web3 domains available for immediate purchase</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge badge-green text-[10px]">{total} Listed</span>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { icon: Globe,      label: 'Total Listed', value: total },
          { icon: TrendingUp, label: 'Avg Score',    value: domains.length ? Math.round(domains.reduce((s, d) => s + (d.score || 0), 0) / domains.length) : '—' },
          { icon: DollarSign, label: 'Price Range',  value: domains.length ? `$${Math.min(...domains.map(d => d.list_price || 999)).toFixed(0)}–$${Math.max(...domains.map(d => d.list_price || 0)).toFixed(0)}` : '—' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="card text-center py-3">
              <Icon size={16} className="text-primary mx-auto mb-1" />
              <p className="font-bold font-mono text-text-primary">{s.value}</p>
              <p className="text-[10px] text-text-muted">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* Search + Sort bar */}
      <div className="flex gap-2 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter listings..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          className="input-field w-auto min-w-[140px]"
        >
          {SORT_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Domain grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-40 rounded-xl" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((domain, i) => (
            <motion.div
              key={domain.id || domain.full_domain || i}
              className="stagger-item"
              style={{ animationDelay: `${i * 0.04}s` }}
            >
              <DomainCard domain={domain} />
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <Sparkles size={32} className="text-text-muted mx-auto mb-3" />
          <p className="text-text-muted text-sm">
            {search ? `No listings match "${search}"` : 'No domains listed yet. Admin can add domains via the Admin Panel.'}
          </p>
        </div>
      )}

      {/* Pagination */}
      {total > 24 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn-outline text-xs disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-sm font-mono text-text-muted">
            Page {page} of {Math.ceil(total / 24)}
          </span>
          <button
            onClick={() => setPage(p => p + 1)}
            disabled={page >= Math.ceil(total / 24)}
            className="btn-outline text-xs disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </AppShell>
  );
}
