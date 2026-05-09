'use client';
// ============================================================
// FILE: frontend/app/trending/page.js
// Tech Stack: Next.js + React + Tailwind + Recharts
// PURPOSE: Live trending domains dashboard with keyword heat map,
//          recent sales, whale activity, and market metrics.
// ============================================================

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { TrendingUp, Activity, Zap, Clock, DollarSign, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import AppShell from '@/components/layout/AppShell';
import DomainCard from '@/components/domain/DomainCard';
import { domainAPI } from '@/lib/api';

// ── Custom chart tooltip ─────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-background-panel border border-background-border rounded-lg px-3 py-2">
        <p className="text-xs font-mono text-text-muted">#{label}</p>
        <p className="text-sm font-bold text-primary">{payload[0].value}</p>
      </div>
    );
  }
  return null;
};

export default function TrendingPage() {
  const { data: trendingData, isLoading, refetch } = useQuery({
    queryKey: ['trending-all'],
    queryFn:  () => domainAPI.trending(24),
    staleTime: 60000,
    refetchInterval: 120000, // auto-refresh every 2 min
  });

  const { data: keywordsData } = useQuery({
    queryKey: ['keywords-trending'],
    queryFn:  () => domainAPI.keywords(),
    staleTime: 300000,
  });

  const domains  = trendingData?.domains || [];
  const keywords = keywordsData?.keywords?.slice(0, 15) || [];

  // Chart data from keywords — Number() converts string to float safely
  const chartData = keywords.map(kw => ({
    keyword: kw.keyword,
    score:   Math.round(Number(kw.trend_score) || 0),
  }));

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <TrendingUp size={24} className="text-primary" />
            Trending Domains
          </h1>
          <p className="page-subtitle">Live market data — updated every 2 minutes</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="pulse-dot" />
          <span className="text-xs font-mono text-text-muted hidden sm:inline">Live</span>
          <button onClick={() => refetch()} className="btn-ghost text-xs flex items-center gap-1">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </div>

      {/* Keyword Trend Chart */}
      <div className="card mb-6">
        <div className="section-header mb-4">
          <Activity size={18} className="text-primary" />
          <h2 className="section-title">Keyword Trend Scores</h2>
        </div>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
              <XAxis
                dataKey="keyword"
                tick={{ fontSize: 10, fontFamily: 'Space Mono', fill: '#8BA4B8' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={{ fontSize: 10, fill: '#8BA4B8' }} axisLine={false} tickLine={false} domain={[0, 100]} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,255,136,0.05)' }} />
              <Bar dataKey="score" radius={[4, 4, 0, 0]} maxBarSize={40}>
                {chartData.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={entry.score >= 85 ? '#00FF88' : entry.score >= 70 ? '#0096FF' : '#1A2530'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trending Domains Grid */}
      <div className="section-header mb-4">
        <Zap size={18} className="text-primary" />
        <h2 className="section-title">Top Domains Right Now</h2>
        <span className="badge badge-green ml-auto text-[10px]">{domains.length} Live</span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-36 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {domains.map((domain, i) => (
            <motion.div
              key={domain.full_domain || i}
              className="stagger-item"
              style={{ animationDelay: `${i * 0.035}s` }}
            >
              <DomainCard domain={domain} />
            </motion.div>
          ))}
        </div>
      )}
    </AppShell>
  );
}