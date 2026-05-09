'use client';
// ============================================================
// FILE: frontend/app/dashboard/page.js
// Tech Stack: Next.js 14 (App Router) + React + Tailwind
// PURPOSE: Main dashboard — market overview, trending domains,
//          AI insights, stats, and arbitrage opportunities.
//          This is what users see first after connecting wallet.
// ============================================================

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  TrendingUp, Zap, Bot, BarChart2, Globe, DollarSign,
  Activity, ArrowUpRight, ArrowDownRight, Star, RefreshCw,
  Search, Clock, AlertTriangle, ChevronRight
} from 'lucide-react';
import Link from 'next/link';
import AppShell from '@/components/layout/AppShell';
import DomainCard from '@/components/domain/DomainCard';
import { domainAPI, aiAPI } from '@/lib/api';
import useStore from '@/lib/store';

// ── Animated stat card ───────────────────────────────────────
function StatCard({ label, value, change, positive, icon: Icon, color = 'primary' }) {
  const colorMap = {
    primary: 'text-primary bg-primary/10',
    blue:    'text-info    bg-info/10',
    yellow:  'text-warning bg-warning/10',
    red:     'text-danger  bg-danger/10',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0  }}
      className="stat-box"
    >
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colorMap[color]}`}>
          <Icon size={15} />
        </div>
      </div>
      <div className="stat-value counter-number mt-2">{value}</div>
      {change !== undefined && (
        <div className={`stat-change flex items-center gap-1 mt-1
                         ${positive ? 'positive' : 'negative'}`}>
          {positive
            ? <ArrowUpRight   size={12} />
            : <ArrowDownRight size={12} />}
          {change} vs last week
        </div>
      )}
    </motion.div>
  );
}

// ── Live market ticker ───────────────────────────────────────
function MarketTicker({ keywords = [] }) {
  return (
    <div className="overflow-hidden relative">
      <div className="flex gap-6 animate-[ticker_20s_linear_infinite]">
        {[...keywords, ...keywords].map((kw, i) => (
          <div key={i} className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs font-mono font-bold
                              ${Number(kw.trend_score) > 85 ? 'text-primary' :
                                Number(kw.trend_score) > 70 ? 'text-info'   : 'text-text-muted'}`}>
              #{kw.keyword?.toUpperCase()}
            </span>
            <span className="text-[10px] font-mono text-text-muted">
              {Number(kw.trend_score || 0).toFixed(0)}↑
            </span>
            <span className="text-text-muted/30">|</span>
          </div>
        ))}
      </div>
      {/* Fade edges */}
      <div className="absolute left-0 top-0 bottom-0 w-8
                      bg-gradient-to-r from-background-card to-transparent pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-8
                      bg-gradient-to-l from-background-card to-transparent pointer-events-none" />
    </div>
  );
}

// ── AI Insight card ──────────────────────────────────────────
function AIInsightCard({ analysis }) {
  if (!analysis) return null;

  const sentimentColor = {
    bullish: 'text-primary border-primary/20 bg-primary/5',
    bearish: 'text-danger  border-danger/20  bg-danger/5',
    neutral: 'text-warning border-warning/20 bg-warning/5',
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0  }}
      className={`card border ${sentimentColor[analysis.market_sentiment] || sentimentColor.neutral}`}
    >
      <div className="flex items-center gap-2 mb-3">
        <Bot size={16} className="flex-shrink-0" />
        <span className="font-semibold text-sm">AI Market Intelligence</span>
        <span className={`badge ml-auto text-[10px]
                          ${analysis.market_sentiment === 'bullish' ? 'badge-green' :
                            analysis.market_sentiment === 'bearish' ? 'badge-red'  : 'badge-yellow'}`}>
          {analysis.market_sentiment?.toUpperCase()}
        </span>
      </div>

      <p className="text-sm text-text-secondary leading-relaxed mb-3">
        {analysis.opportunity_alert}
      </p>

      {/* Hot categories */}
      <div className="flex flex-wrap gap-1.5">
        {analysis.hot_categories?.slice(0, 4).map((cat, i) => (
          <span key={i} className="badge badge-gray text-[10px]">{cat}</span>
        ))}
      </div>

      <div className="mt-3 pt-3 border-t border-current/20">
        <p className="text-xs text-text-muted leading-relaxed">
          {analysis.weekly_forecast}
        </p>
      </div>
    </motion.div>
  );
}

// ============================================================
// DASHBOARD PAGE
// ============================================================
export default function DashboardPage() {
  const { addNotification } = useStore();

  // Fetch trending domains
  const { data: trendingData, isLoading: trendingLoading, refetch: refetchTrending } = useQuery({
    queryKey: ['trending-domains'],
    queryFn:  () => domainAPI.trending(12),
    staleTime: 60000, // 1 minute
  });

  // Fetch keywords for ticker
  const { data: keywordsData } = useQuery({
    queryKey: ['keywords'],
    queryFn:  () => domainAPI.keywords(),
    staleTime: 300000, // 5 minutes
  });

  // Fetch AI market analysis
  const { data: marketData, isLoading: marketLoading } = useQuery({
    queryKey: ['market-analysis'],
    queryFn:  () => domainAPI.marketAnalysis(),
    staleTime: 300000, // 5 minutes
  });

  const trending  = trendingData?.domains || [];
  const keywords  = keywordsData?.keywords || [];
  const analysis  = marketData?.analysis;

  // Platform stats (mock for MVP — replace with real API)
  const stats = [
    { label: 'Domains Tracked',  value: '142.8K',  change: '+12.4%', positive: true,  icon: Globe,     color: 'primary' },
    { label: 'Total Volume',     value: '$4.2M',   change: '+8.1%',  positive: true,  icon: DollarSign,color: 'blue'    },
    { label: 'Active Arbitrage', value: '28',      change: '-3',     positive: false, icon: Zap,       color: 'yellow'  },
    { label: 'AI Signals Today', value: '94',      change: '+18',    positive: true,  icon: Bot,       color: 'primary' },
  ];

  return (
    <AppShell>
      {/* Page header */}
      <div className="page-header mb-8">
        <div>
          <h1 className="page-title font-display">
            <span className="text-primary">Domain</span> Intelligence Hub
          </h1>
          <p className="page-subtitle">
            Real-time Web3 domain market data, AI insights, and arbitrage opportunities
          </p>
        </div>
        <button
          onClick={() => { refetchTrending(); addNotification({ type: 'info', message: 'Data refreshed.' }); }}
          className="btn-ghost hidden md:flex items-center gap-2"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
        {stats.map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08 }}>
            <StatCard {...stat} />
          </motion.div>
        ))}
      </div>

      {/* Trending Keywords Ticker */}
      {keywords.length > 0 && (
        <div className="card mb-6 py-3">
          <div className="flex items-center gap-3 mb-2">
            <div className="pulse-dot" />
            <span className="text-xs font-mono text-text-muted uppercase tracking-wider">
              Trending Keywords
            </span>
          </div>
          <MarketTicker keywords={keywords} />
        </div>
      )}

      {/* Main content: 2-column on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* LEFT: Trending Domains (takes 2/3 width) */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="section-header">
              <TrendingUp size={18} className="text-primary" />
              <h2 className="section-title">Trending Domains</h2>
            </div>
            <Link href="/trending" className="text-xs text-primary font-mono
                                             hover:text-primary/80 flex items-center gap-1">
              View all <ChevronRight size={12} />
            </Link>
          </div>

          {trendingLoading ? (
            // Loading skeletons
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton h-36 rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {trending.slice(0, 8).map((domain, i) => (
                <motion.div
                  key={domain.full_domain || domain.name || i}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0  }}
                  transition={{ delay: i * 0.06 }}
                >
                  <DomainCard domain={domain} />
                </motion.div>
              ))}
            </div>
          )}

          {/* Quick Search CTA */}
          <Link href="/search"
            className="flex items-center justify-between mt-4 p-4 card-hover">
            <div className="flex items-center gap-3">
              <Search size={18} className="text-primary" />
              <div>
                <p className="text-sm font-semibold text-text-primary">Search Any Domain</p>
                <p className="text-xs text-text-muted">Check availability, score, and value instantly</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-text-muted" />
          </Link>
        </div>

        {/* RIGHT: AI Insights + Top Keywords */}
        <div className="space-y-4">
          {/* AI Insight */}
          <div>
            <div className="section-header mb-3">
              <Bot size={18} className="text-primary" />
              <h2 className="section-title">AI Market Brief</h2>
            </div>
            {marketLoading
              ? <div className="skeleton h-48 rounded-xl" />
              : <AIInsightCard analysis={analysis} />
            }
          </div>

          {/* Top Keywords */}
          <div>
            <div className="section-header mb-3">
              <Activity size={18} className="text-primary" />
              <h2 className="section-title">Hot Keywords</h2>
            </div>
            <div className="card space-y-2">
              {keywords.slice(0, 8).map((kw, i) => (
                <Link
                  key={kw.keyword}
                  href={`/search?q=${kw.keyword}`}
                  className="flex items-center justify-between py-2
                             border-b border-background-border last:border-0
                             hover:bg-background-hover -mx-4 px-4
                             transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-text-muted font-mono w-5">
                      #{i + 1}
                    </span>
                    <span className="text-sm font-semibold text-text-primary
                                     group-hover:text-primary transition-colors">
                      #{kw.keyword}
                    </span>
                    {kw.category && (
                      <span className="badge badge-gray text-[10px]">{kw.category}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1 rounded-full bg-background-border overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary/60"
                        style={{ width: `${Number(kw.trend_score) || 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-primary w-8 text-right">
                      {Number(kw.trend_score || 0).toFixed(0)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: '/generator', icon: Bot,        label: 'AI Generate', color: 'text-primary' },
              { href: '/arbitrage', icon: Zap,         label: 'Arbitrage',   color: 'text-warning' },
              { href: '/trending',  icon: TrendingUp,  label: 'Trending',    color: 'text-info'    },
              { href: '/search',    icon: Search,      label: 'Search',      color: 'text-primary' },
            ].map(item => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}
                      className="card-hover flex flex-col items-center justify-center py-4 gap-2">
                  <Icon size={20} className={item.color} />
                  <span className="text-xs font-medium text-text-secondary">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Price Trend TLDs */}
      {analysis?.price_trends && (
        <div className="mt-6 card">
          <div className="section-header mb-4">
            <BarChart2 size={18} className="text-primary" />
            <h2 className="section-title">TLD Price Trends</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {Object.entries(analysis.price_trends).map(([tld, trend]) => (
              <div key={tld} className="text-center p-3 bg-background-panel rounded-xl">
                <p className="font-display font-bold text-text-primary text-sm">{tld}</p>
                <p className={`text-xs font-mono mt-1
                               ${trend === 'rising'   ? 'text-primary' :
                                 trend === 'declining' ? 'text-danger'  : 'text-warning'}`}>
                  {trend === 'rising' ? '↑' : trend === 'declining' ? '↓' : '→'} {trend}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}