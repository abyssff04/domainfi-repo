'use client';
// ============================================================
// FILE: frontend/app/arbitrage/page.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Domain arbitrage execution center. Shows active
//          jobs, allows manual execution, displays profit stats.
//          All 3 modes (affiliate, smart buy, inventory) visible.
// ============================================================

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, TrendingUp, DollarSign, AlertTriangle, CheckCircle,
  XCircle, Clock, Play, Info, Shield, Activity
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { arbitrageAPI, domainAPI } from '@/lib/api';
import useStore from '@/lib/store';

// ── Mode explanation cards ───────────────────────────────────
const MODES = [
  {
    id:    'affiliate',
    icon:  Shield,
    title: 'Affiliate Mode',
    tag:   'Safe',
    color: 'blue',
    desc:  'Redirect users to domain providers and earn affiliate commission. Zero capital at risk. Perfect for MVP.',
    risk:  'No Risk',
  },
  {
    id:    'smart_purchase',
    icon:  Zap,
    title: 'Smart Purchase',
    tag:   'Semi-Auto',
    color: 'yellow',
    desc:  'Real-time availability check → instant API purchase → assign to user or relist at markup.',
    risk:  'Medium Risk',
  },
  {
    id:    'inventory',
    icon:  DollarSign,
    title: 'Inventory Mode',
    tag:   'Direct Sale',
    color: 'primary',
    desc:  'Platform-owned domains sold directly. Highest profit margins. Requires initial capital.',
    risk:  'Controlled',
  },
];

// ── Manual execution form ────────────────────────────────────
function ManualExecutionForm({ onExecute, loading }) {
  const [domain, setDomain]   = useState('');
  const [mode,   setMode]     = useState('affiliate');
  const [price,  setPrice]    = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!domain.trim()) return;
    onExecute({ domainName: domain.trim(), mode, price: price ? parseFloat(price) : null });
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h3 className="font-semibold text-text-primary flex items-center gap-2">
        <Play size={16} className="text-primary" />
        Manual Execution
      </h3>

      <div>
        <label className="text-xs font-mono uppercase tracking-wider text-text-muted block mb-1.5">
          Domain Name
        </label>
        <input
          type="text"
          value={domain}
          onChange={e => setDomain(e.target.value)}
          placeholder="e.g. defiking.eth"
          className="input-field font-mono"
          required
        />
      </div>

      <div>
        <label className="text-xs font-mono uppercase tracking-wider text-text-muted block mb-1.5">
          Execution Mode
        </label>
        <div className="grid grid-cols-3 gap-2">
          {['affiliate', 'smart_purchase', 'inventory'].map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`py-2 px-2 rounded-lg text-xs font-mono border transition-all
                          ${mode === m
                            ? 'bg-primary/10 border-primary/40 text-primary'
                            : 'border-background-border text-text-muted hover:border-primary/20'}`}
            >
              {m === 'affiliate' ? 'Affiliate' : m === 'smart_purchase' ? 'Smart Buy' : 'Inventory'}
            </button>
          ))}
        </div>
      </div>

      {mode === 'smart_purchase' && (
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-text-muted block mb-1.5">
            Target Sell Price (USD, optional)
          </label>
          <input
            type="number"
            value={price}
            onChange={e => setPrice(e.target.value)}
            placeholder="e.g. 299"
            className="input-field"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !domain.trim()}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        {loading ? (
          <span className="w-4 h-4 rounded-full border-2 border-background border-t-transparent animate-spin" />
        ) : (
          <><Zap size={14} /> Execute</>
        )}
      </button>
    </form>
  );
}

// ── Execution result display ─────────────────────────────────
function ExecutionResult({ result }) {
  if (!result) return null;

  const isSuccess = result.success;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`card border ${isSuccess ? 'border-primary/30 bg-primary/5' : 'border-danger/30 bg-danger/5'}`}
    >
      <div className="flex items-start gap-3">
        {isSuccess
          ? <CheckCircle size={20} className="text-primary flex-shrink-0 mt-0.5" />
          : <XCircle    size={20} className="text-danger  flex-shrink-0 mt-0.5" />
        }
        <div className="flex-1">
          <p className={`font-semibold text-sm ${isSuccess ? 'text-primary' : 'text-danger'}`}>
            {isSuccess ? 'Execution Successful' : 'Execution Failed'}
          </p>
          <p className="text-sm text-text-secondary mt-1">{result.message}</p>

          {/* Success details */}
          {isSuccess && result.mode === 'smart_purchase' && (
            <div className="grid grid-cols-3 gap-3 mt-3">
              {[
                { label: 'Buy Price',  value: result.buy_price  ? `$${result.buy_price}`  : '—' },
                { label: 'Your Price', value: result.your_price ? `$${result.your_price.toFixed(2)}` : '—' },
                { label: 'Profit',     value: result.profit     ? `$${result.profit.toFixed(2)}`     : '—' },
              ].map(s => (
                <div key={s.label} className="text-center">
                  <p className="text-[10px] text-text-muted">{s.label}</p>
                  <p className="font-mono font-bold text-primary">{s.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Fallback link */}
          {!isSuccess && result.fallback && (
            <a href={result.fallback} target="_blank" rel="noopener noreferrer"
               className="inline-block mt-2 text-xs text-primary underline">
              Try directly on provider →
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================
// ARBITRAGE PAGE
// ============================================================
export default function ArbitragePage() {
  const { addNotification, isLoggedIn } = useStore();
  const [execLoading, setExecLoading]   = useState(false);
  const [execResult,  setExecResult]    = useState(null);

  // Fetch stats
  const { data: statsData } = useQuery({
    queryKey: ['arbitrage-stats'],
    queryFn:  () => arbitrageAPI.stats(30),
    staleTime: 60000,
    enabled:  isLoggedIn,
  });

  const stats = statsData?.summary;

  const handleExecute = async (params) => {
    setExecLoading(true);
    setExecResult(null);
    try {
      const result = await arbitrageAPI.execute(params);
      setExecResult(result);

      // Handle affiliate redirect
      if (result.mode === 'affiliate' && result.affiliate_url) {
        window.open(result.affiliate_url, '_blank', 'noopener,noreferrer');
      }

      addNotification({
        type:    result.success ? 'success' : 'warning',
        message: result.message || (result.success ? 'Executed!' : 'Execution failed.')
      });
    } catch (err) {
      addNotification({ type: 'error', message: 'Execution error: ' + (err.message || '') });
    } finally {
      setExecLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Zap size={24} className="text-warning" />
            Arbitrage Engine
          </h1>
          <p className="page-subtitle">
            Domain trading execution center — 3 modes, intelligent routing
          </p>
        </div>
      </div>

      {/* Execution Modes Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {MODES.map((mode, i) => {
          const Icon   = mode.icon;
          const colors = { blue: 'text-info border-info/20 bg-info/5', yellow: 'text-warning border-warning/20 bg-warning/5', primary: 'text-primary border-primary/20 bg-primary/5' };
          return (
            <motion.div key={mode.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`card border ${colors[mode.color]}`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon size={18} />
                <span className="font-semibold text-sm">{mode.title}</span>
                <span className={`badge ml-auto text-[10px]
                  ${mode.color === 'blue' ? 'badge-blue' : mode.color === 'yellow' ? 'badge-yellow' : 'badge-green'}`}>
                  {mode.tag}
                </span>
              </div>
              <p className="text-xs text-text-muted leading-relaxed">{mode.desc}</p>
              <p className="text-[10px] font-mono mt-2 opacity-75">Risk: {mode.risk}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Manual execution */}
        <div className="lg:col-span-1 space-y-4">
          <ManualExecutionForm onExecute={handleExecute} loading={execLoading} />
          <AnimatePresence>
            {execResult && <ExecutionResult result={execResult} />}
          </AnimatePresence>

          {/* Warning notice */}
          <div className="alert-warning text-xs">
            <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-0.5">⚠️ Smart Purchase Warning</p>
              <p>Auto-buy uses real capital. Ensure admin has enabled it and max price limits are configured before use.</p>
            </div>
          </div>
        </div>

        {/* Right: Stats + Activity */}
        <div className="lg:col-span-2">
          {/* Stats grid */}
          {stats ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Total Jobs',    value: stats.total_jobs  || 0,    color: 'text-text-primary' },
                { label: 'Wins',          value: stats.wins        || 0,    color: 'text-primary' },
                { label: 'Losses',        value: stats.losses      || 0,    color: 'text-danger'  },
                { label: 'Total Profit',  value: '$' + (stats.total_profit || 0).toFixed(2), color: 'text-primary' },
                { label: 'Avg Profit',    value: '$' + (stats.avg_profit   || 0).toFixed(2), color: 'text-info'    },
                { label: 'Best Trade',    value: '$' + (stats.best_trade   || 0).toFixed(2), color: 'text-warning' },
              ].map(s => (
                <div key={s.label} className="card text-center">
                  <p className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</p>
                  <p className="stat-label mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="card text-center py-8 mb-4">
              <Activity size={28} className="text-text-muted mx-auto mb-2" />
              <p className="text-text-muted text-sm">
                {isLoggedIn ? 'No arbitrage activity yet.' : 'Connect wallet to view stats.'}
              </p>
            </div>
          )}

          {/* Info card */}
          <div className="card">
            <div className="flex items-start gap-3">
              <Info size={16} className="text-info flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-text-primary text-sm mb-1">
                  How Arbitrage Works
                </p>
                <ol className="text-xs text-text-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>User clicks "Buy" on any domain from search or trending</li>
                  <li>System checks the domain's execution mode (affiliate/smart/inventory)</li>
                  <li>Affiliate: user redirected to provider (commission earned)</li>
                  <li>Smart Purchase: system re-checks availability in real-time, buys if available, lists at 2-3x markup</li>
                  <li>Inventory: platform sells domain it already owns at set price</li>
                  <li>All transactions tracked, profit calculated, admin notified</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
