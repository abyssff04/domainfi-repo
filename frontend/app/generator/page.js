'use client';
// ============================================================
// FILE: frontend/app/generator/page.js
// Tech Stack: Next.js + React + Tailwind + Claude AI
// PURPOSE: AI Domain Generator page. User enters a concept/idea
//          and Claude generates premium Web3 domain names with
//          scores, valuations, and rationale.
// ============================================================

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, Sparkles, Wand2, RefreshCw, Download, Copy,
  CheckCircle, AlertCircle, TrendingUp, DollarSign
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import DomainCard from '@/components/domain/DomainCard';
import { aiAPI } from '@/lib/api';
import useStore from '@/lib/store';

// ── Category options ─────────────────────────────────────────
const CATEGORIES = [
  'DeFi', 'AI', 'Gaming', 'NFT', 'DAO', 'Infrastructure',
  'Meme', 'Social', 'Identity', 'Finance', 'Art', 'Music'
];

// ── TLD options ──────────────────────────────────────────────
const TLD_OPTIONS = [
  { value: '.eth',        label: '.eth',        chain: 'ETH' },
  { value: '.sol',        label: '.sol',        chain: 'SOL' },
  { value: '.crypto',     label: '.crypto',     chain: 'POLY' },
  { value: '.nft',        label: '.nft',        chain: 'POLY' },
  { value: '.wallet',     label: '.wallet',     chain: 'POLY' },
  { value: '.x',          label: '.x',          chain: 'POLY' },
  { value: '.blockchain', label: '.blockchain', chain: 'POLY' },
  { value: '.dao',        label: '.dao',        chain: 'POLY' },
];

// ── Example prompts ──────────────────────────────────────────
const EXAMPLE_PROMPTS = [
  'DeFi lending protocol for institutional investors',
  'AI-powered crypto trading bot',
  'NFT marketplace for music rights',
  'Decentralized social network',
  'Web3 gaming tournament platform',
  'Cross-chain DEX aggregator',
];

export default function GeneratorPage() {
  const { addNotification } = useStore();

  const [prompt,      setPrompt]      = useState('');
  const [category,    setCategory]    = useState('DeFi');
  const [selectedTlds, setTlds]       = useState(['.eth', '.sol', '.nft']);
  const [count,       setCount]       = useState(20);
  const [results,     setResults]     = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState(null);
  const [copiedId,    setCopiedId]    = useState(null);

  // ── Toggle TLD selection ──────────────────────────────────────
  const toggleTld = (tld) => {
    setTlds(prev =>
      prev.includes(tld)
        ? prev.filter(t => t !== tld)
        : [...prev, tld]
    );
  };

  // ── Run generation ───────────────────────────────────────────
  const generate = async () => {
    if (!prompt.trim()) {
      addNotification({ type: 'warning', message: 'Please enter a concept or idea first.' });
      return;
    }
    if (selectedTlds.length === 0) {
      addNotification({ type: 'warning', message: 'Select at least one TLD.' });
      return;
    }

    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const data = await aiAPI.generate(prompt, {
        category,
        count,
        tlds: selectedTlds
      });

      setResults(data);

      if (data.suggestions?.length > 0) {
        addNotification({
          type:    'success',
          title:   'Domains Generated!',
          message: `${data.suggestions.length} premium domain names ready.`
        });
      }

    } catch (err) {
      const msg = err.message || 'AI generation failed. Check your API key.';
      setError(msg);
      addNotification({ type: 'error', message: msg });
    } finally {
      setLoading(false);
    }
  };

  // ── Copy domain name ─────────────────────────────────────────
  const copyDomain = (domain, id) => {
    navigator.clipboard.writeText(domain);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ── Export as CSV ────────────────────────────────────────────
  const exportCSV = () => {
    if (!results?.suggestions) return;
    const csv = [
      'Domain,TLD,Score,EstimatedValue,Category,Keywords',
      ...results.suggestions.map(d =>
        `${d.full_domain},${d.tld},${d.score},${d.estimated_value_usd},${d.category},"${d.keywords?.join(' ')}"`
      )
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `domainfi-${Date.now()}.csv`;
    a.click();
  };

  return (
    <AppShell>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bot size={24} className="text-primary" />
            AI Domain Generator
          </h1>
          <p className="page-subtitle">
            Claude AI generates premium, brandable Web3 domain names from any concept
          </p>
        </div>
      </div>

      {/* Two-column: Config (left) + Results (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* Config Panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Prompt input */}
          <div className="card">
            <label className="block text-xs font-mono uppercase tracking-wider
                             text-text-muted mb-2">
              Your Concept or Idea
            </label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. DeFi lending protocol for institutional investors, AI trading bot, NFT gaming platform..."
              rows={4}
              className="input-field resize-none"
            />

            {/* Example prompts */}
            <div className="mt-3">
              <p className="text-[10px] text-text-muted font-mono uppercase tracking-wider mb-2">
                Try an example:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map(ex => (
                  <button
                    key={ex}
                    onClick={() => setPrompt(ex)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-background-hover
                               text-text-muted hover:text-primary hover:bg-primary/10
                               transition-all border border-background-border"
                  >
                    {ex.length > 30 ? ex.slice(0, 30) + '...' : ex}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category */}
          <div className="card">
            <label className="block text-xs font-mono uppercase tracking-wider
                             text-text-muted mb-2">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`badge cursor-pointer transition-all
                              ${category === cat ? 'badge-green' : 'badge-gray'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* TLD Selection */}
          <div className="card">
            <label className="block text-xs font-mono uppercase tracking-wider
                             text-text-muted mb-2">Target TLDs</label>
            <div className="grid grid-cols-2 gap-1.5">
              {TLD_OPTIONS.map(tld => (
                <button
                  key={tld.value}
                  onClick={() => toggleTld(tld.value)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg
                              text-sm transition-all border
                              ${selectedTlds.includes(tld.value)
                                ? 'border-primary/40 bg-primary/10 text-primary'
                                : 'border-background-border text-text-muted hover:border-primary/20'}`}
                >
                  <span className="font-mono font-bold">{tld.label}</span>
                  <span className="text-[10px] opacity-60">{tld.chain}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Count */}
          <div className="card">
            <label className="block text-xs font-mono uppercase tracking-wider
                             text-text-muted mb-2">
              Number of Results: <span className="text-primary">{count}</span>
            </label>
            <input
              type="range"
              min="5" max="30" step="5"
              value={count}
              onChange={e => setCount(parseInt(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-text-muted font-mono mt-1">
              <span>5</span><span>10</span><span>15</span><span>20</span><span>25</span><span>30</span>
            </div>
          </div>

          {/* Generate button */}
          <button
            onClick={generate}
            disabled={loading || !prompt.trim()}
            className="btn-primary w-full py-3.5 flex items-center justify-center gap-2
                       text-base"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-background
                                 border-t-transparent animate-spin" />
                Claude AI is thinking...
              </>
            ) : (
              <>
                <Wand2 size={18} />
                Generate Premium Domains
              </>
            )}
          </button>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {/* Loading state */}
            {loading && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-16 gap-4"
              >
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-spin"
                       style={{ borderTopColor: 'var(--color-primary)' }} />
                  <div className="absolute inset-3 rounded-full bg-primary/10 flex items-center justify-center">
                    <Bot size={24} className="text-primary animate-float" />
                  </div>
                </div>
                <div className="text-center">
                  <p className="font-semibold text-text-primary mb-1">Claude AI Generating...</p>
                  <p className="text-sm text-text-muted">
                    Analyzing market trends and creating premium domain names
                  </p>
                </div>
              </motion.div>
            )}

            {/* Error state */}
            {error && !loading && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="alert-danger"
              >
                <AlertCircle size={16} />
                <div>
                  <p className="font-semibold mb-1">Generation Failed</p>
                  <p className="text-sm">{error}</p>
                  <p className="text-xs mt-2 opacity-75">
                    Check that your ANTHROPIC_API_KEY is set in backend/.env
                  </p>
                </div>
              </motion.div>
            )}

            {/* Results */}
            {results && !loading && (
              <motion.div
                key="results"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {/* Results header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display font-bold text-text-primary">
                      {results.suggestions?.length} Domains Generated
                    </h2>
                    <p className="text-xs text-text-muted font-mono mt-0.5">
                      For: "{results.prompt}"
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => generate()} className="btn-ghost text-xs flex items-center gap-1">
                      <RefreshCw size={12} /> Regenerate
                    </button>
                    <button onClick={exportCSV} className="btn-outline text-xs flex items-center gap-1">
                      <Download size={12} /> Export CSV
                    </button>
                  </div>
                </div>

                {/* Stats bar */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[
                    { label: 'Avg Score',  value: Math.round(results.suggestions?.reduce((s, d) => s + (d.score || 0), 0) / (results.suggestions?.length || 1)) },
                    { label: 'Est. Value', value: '$' + Math.round(results.suggestions?.reduce((s, d) => s + (d.estimated_value_usd || 0), 0) / (results.suggestions?.length || 1)).toLocaleString() },
                    { label: 'TLDs',       value: [...new Set(results.suggestions?.map(d => d.tld))].length },
                  ].map(stat => (
                    <div key={stat.label} className="card text-center py-3">
                      <p className="stat-value text-xl">{stat.value}</p>
                      <p className="stat-label mt-0.5">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {/* Domain list */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {results.suggestions?.map((domain, i) => (
                    <motion.div
                      key={domain.full_domain || i}
                      className="stagger-item"
                      style={{ animationDelay: `${i * 0.04}s` }}
                    >
                      <div className="domain-card group">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-display font-bold text-base">
                              <span className="text-text-primary">{domain.name}</span>
                              <span className="text-primary">{domain.tld}</span>
                            </p>
                            {domain.rationale && (
                              <p className="text-xs text-text-muted mt-1 leading-relaxed">
                                {domain.rationale}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                            <div className="text-right">
                              <p className={`text-sm font-bold font-mono
                                            ${domain.score >= 80 ? 'text-primary' :
                                              domain.score >= 65 ? 'text-info'   :
                                              domain.score >= 50 ? 'text-warning': 'text-text-muted'}`}>
                                {domain.score}
                              </p>
                              {domain.estimated_value_usd && (
                                <p className="text-[10px] text-text-muted font-mono">
                                  ~${domain.estimated_value_usd?.toLocaleString()}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Keywords */}
                        {domain.keywords?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {domain.keywords.map(k => (
                              <span key={k} className="badge badge-gray text-[10px]">{k}</span>
                            ))}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-background-border">
                          <button
                            onClick={() => copyDomain(domain.full_domain, domain.full_domain)}
                            className="btn-ghost text-xs flex items-center gap-1 py-1.5"
                          >
                            {copiedId === domain.full_domain
                              ? <><CheckCircle size={11} className="text-primary" /> Copied!</>
                              : <><Copy size={11} /> Copy</>
                            }
                          </button>
                          <a
                            href={`https://app.ens.domains/name/${domain.full_domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-outline text-xs py-1.5 px-3 flex items-center gap-1 ml-auto"
                          >
                            <Sparkles size={11} /> Register
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Initial state */}
            {!results && !loading && !error && (
              <motion.div
                key="empty"
                className="flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-20 h-20 rounded-3xl bg-primary/10 border border-primary/20
                                flex items-center justify-center mb-4 animate-float">
                  <Bot size={36} className="text-primary" />
                </div>
                <h3 className="font-display font-bold text-xl text-text-primary mb-2">
                  AI Domain Intelligence
                </h3>
                <p className="text-text-muted max-w-sm text-sm leading-relaxed">
                  Enter your concept and Claude AI will generate premium, brandable
                  Web3 domain names ranked by market value and trend alignment.
                </p>
                <div className="mt-6 flex items-center gap-3 text-xs text-text-muted">
                  <span className="flex items-center gap-1">
                    <Sparkles size={12} className="text-primary" /> AI-Powered
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <TrendingUp size={12} className="text-primary" /> Trend-Scored
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <DollarSign size={12} className="text-primary" /> Value-Estimated
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AppShell>
  );
}
