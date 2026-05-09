'use client';
// ============================================================
// FILE: frontend/app/admin/page.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Admin-only control panel. Accessible only to users
//          with role='admin'. Shows full platform overview,
//          sniper alerts, user management, domain management,
//          and platform settings.
// ============================================================

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Shield, Users, Globe, Zap, Bell, Settings, BarChart2, DollarSign,
  AlertTriangle, CheckCircle, Trash2, Flag, Eye, TrendingUp, Bot,
  RefreshCw, ToggleLeft, ToggleRight, Plus, X
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { adminAPI } from '@/lib/api';
import useStore from '@/lib/store';
import { useRouter } from 'next/navigation';

// ── Admin gate ────────────────────────────────────────────────
// Redirect non-admins away from this page
function AdminGate({ children }) {
  const { isAdmin, isLoggedIn } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (!isLoggedIn || !isAdmin) {
      router.push('/dashboard');
    }
  }, [isAdmin, isLoggedIn]);

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Shield size={40} className="text-danger" />
        <p className="font-semibold text-text-primary">Admin Access Required</p>
        <p className="text-text-muted text-sm">Redirecting...</p>
      </div>
    );
  }
  return children;
}

// ── Stat card ─────────────────────────────────────────────────
function AdminStat({ label, value, icon: Icon, color = 'primary', subtitle }) {
  const colors = {
    primary: 'text-primary bg-primary/10',
    blue:    'text-info    bg-info/10',
    yellow:  'text-warning bg-warning/10',
    red:     'text-danger  bg-danger/10',
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-2">
        <span className="stat-label">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[color]}`}>
          <Icon size={14} />
        </div>
      </div>
      <p className="stat-value">{value ?? '—'}</p>
      {subtitle && <p className="text-xs text-text-muted mt-1">{subtitle}</p>}
    </div>
  );
}

// ── Tab system ────────────────────────────────────────────────
const TABS = [
  { id: 'overview',  label: 'Overview',  icon: BarChart2 },
  { id: 'alerts',    label: 'Alerts',    icon: Bell },
  { id: 'domains',   label: 'Domains',   icon: Globe },
  { id: 'users',     label: 'Users',     icon: Users },
  { id: 'settings',  label: 'Settings',  icon: Settings },
];

// ============================================================
// ADMIN PAGE
// ============================================================
export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const { addNotification } = useStore();
  const qc = useQueryClient();

  // Fetch dashboard data
  const { data: dashData, isLoading: dashLoading, refetch } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn:  adminAPI.dashboard,
    staleTime: 30000,
  });

  const overview = dashData?.overview || {};

  return (
    <AppShell>
      {/* Admin header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-danger/10 border border-danger/30
                          flex items-center justify-center">
            <Shield size={18} className="text-danger" />
          </div>
          <div>
            <h1 className="page-title">Admin Control Panel</h1>
            <p className="page-subtitle">Platform management — restricted access</p>
          </div>
        </div>
        <button onClick={() => refetch()} className="btn-ghost text-xs flex items-center gap-1">
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      <AdminGate>
        {/* Tab bar */}
        <div className="tab-bar mb-6">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`tab-item flex items-center justify-center gap-2
                            ${activeTab === tab.id ? 'active' : ''}`}
              >
                <Icon size={14} className="hidden sm:block" />
                <span>{tab.label}</span>
                {tab.id === 'alerts' && overview.unread_alerts > 0 && (
                  <span className="w-4 h-4 rounded-full bg-danger text-white text-[9px]
                                   flex items-center justify-center font-bold">
                    {overview.unread_alerts}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {activeTab === 'overview' && (
          <OverviewTab overview={overview} dashData={dashData} loading={dashLoading} />
        )}
        {activeTab === 'alerts' && (
          <AlertsTab />
        )}
        {activeTab === 'domains' && (
          <DomainsTab addNotification={addNotification} />
        )}
        {activeTab === 'users' && (
          <UsersTab addNotification={addNotification} />
        )}
        {activeTab === 'settings' && (
          <SettingsTab addNotification={addNotification} />
        )}
      </AdminGate>
    </AppShell>
  );
}

// ── Overview Tab ─────────────────────────────────────────────
function OverviewTab({ overview, dashData, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skeleton h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <AdminStat label="Total Revenue"       value={`$${Number(overview.total_revenue || 0).toFixed(2)}`} icon={DollarSign} color="primary" />
        <AdminStat label="Total Profit"        value={`$${Number(overview.total_profit  || 0).toFixed(2)}`} icon={TrendingUp} color="blue" />
        <AdminStat label="Total Users"         value={overview.total_users || 0}   icon={Users}  color="yellow" />
        <AdminStat label="Total Domains"       value={overview.total_domains || 0} icon={Globe}  color="primary" />
        <AdminStat label="Pending Arbitrage"   value={overview.pending_arbitrage || 0} icon={Zap} color="yellow" />
        <AdminStat label="Unread Alerts"       value={overview.unread_alerts || 0} icon={Bell}   color="red" />
        <AdminStat label="Arbitrage Wins (7d)" value={dashData?.arbitrage_stats?.summary?.wins || 0} icon={CheckCircle} color="primary" />
        <AdminStat label="Arbitrage Profit (7d)" value={`$${(dashData?.arbitrage_stats?.summary?.total_profit || 0).toFixed(2)}`} icon={DollarSign} color="blue" />
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <h3 className="font-semibold text-text-primary mb-4 flex items-center gap-2">
          <BarChart2 size={16} className="text-primary" /> Recent Transactions
        </h3>
        <div className="table-wrapper">
          <table className="table">
            <thead>n
              <tr>
                <th>Domain</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Profit</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {(dashData?.recent_transactions || []).map(tx => (
                <tr key={tx.id}>
                  <td className="font-mono text-primary text-xs">{tx.full_domain || '—'}</td>
                  <td>
                    <span className={`badge text-[10px]
                      ${tx.tx_type === 'sale'               ? 'badge-green' :
                        tx.tx_type === 'arbitrage'          ? 'badge-yellow' :
                        tx.tx_type === 'affiliate_redirect' ? 'badge-blue'   : 'badge-gray'}`}>
                      {tx.tx_type}
                    </span>
                  </td>
                  <td className="font-mono text-text-primary">${tx.amount?.toFixed(2) || '—'}</td>
                  <td className="font-mono text-primary">${tx.profit?.toFixed(2) || '—'}</td>
                  <td>
                    <span className={`badge text-[10px]
                      ${tx.status === 'completed' ? 'badge-green' :
                        tx.status === 'failed'    ? 'badge-red'   : 'badge-yellow'}`}>
                      {tx.status}
                    </span>
                  </td>
                  <td className="text-xs font-mono">
                    {tx.created_at ? new Date(tx.created_at).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
              {!dashData?.recent_transactions?.length && (
                <tr><td colSpan={6} className="text-center text-text-muted py-8">No transactions yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Alerts Tab ───────────────────────────────────────────────
function AlertsTab() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-alerts'],
    queryFn:  () => adminAPI.alerts(),
    staleTime: 30000,
  });

  const qc = useQueryClient();

  const markRead = async (id) => {
    await adminAPI.markAlertRead(id);
    qc.invalidateQueries({ queryKey: ['admin-alerts'] });
  };

  const urgencyColor = {
    critical: 'border-danger/40   bg-danger/5   text-danger',
    high:     'border-warning/40  bg-warning/5  text-warning',
    medium:   'border-info/40     bg-info/5     text-info',
    low:      'border-border      bg-transparent text-text-muted',
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-text-primary">Sniper Alerts</h3>
        <button onClick={() => refetch()} className="btn-ghost text-xs">
          <RefreshCw size={12} />
        </button>
      </div>

      {isLoading && Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="skeleton h-16 rounded-xl" />
      ))}

      {data?.alerts?.map(alert => (
        <div
          key={alert.id}
          className={`card border flex items-start justify-between gap-4
                      ${urgencyColor[alert.urgency]} ${alert.is_read ? 'opacity-50' : ''}`}
        >
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono font-bold text-sm">{alert.domain_name}</span>
              <span className={`badge text-[10px]
                ${alert.urgency === 'critical' ? 'badge-red' :
                  alert.urgency === 'high'     ? 'badge-yellow' :
                  alert.urgency === 'medium'   ? 'badge-blue' : 'badge-gray'}`}>
                {alert.urgency?.toUpperCase()}
              </span>
              <span className="badge badge-gray text-[10px]">{alert.alert_type}</span>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span>Score: <strong className="text-primary">{alert.score}</strong></span>
              <span>Est. Value: <strong className="text-primary">${alert.estimated_value?.toLocaleString() || '—'}</strong></span>
              <span className="text-text-muted">{new Date(alert.detected_at).toLocaleDateString()}</span>
            </div>
          </div>
          {!alert.is_read && (
            <button
              onClick={() => markRead(alert.id)}
              className="btn-ghost text-xs flex-shrink-0"
            >
              <CheckCircle size={14} />
            </button>
          )}
        </div>
      ))}

      {!isLoading && !data?.alerts?.length && (
        <div className="text-center py-12 text-text-muted">
          <Bell size={28} className="mx-auto mb-2" />
          <p className="text-sm">No alerts yet. The Domain Sniper will populate this.</p>
        </div>
      )}
    </div>
  );
}

// ── Domains Tab ──────────────────────────────────────────────
function DomainsTab({ addNotification }) {
  const [showAdd, setShowAdd] = useState(false);
  const [form,    setForm]    = useState({ name: '', tld: '.eth', list_price: '', purchase_price: '', category: '', source_mode: 'inventory' });
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-domains'],
    queryFn:  adminAPI.domains,
  });

  const addDomain = async (e) => {
    e.preventDefault();
    try {
      await adminAPI.addDomain(form);
      addNotification({ type: 'success', message: 'Domain added to inventory.' });
      setShowAdd(false);
      setForm({ name: '', tld: '.eth', list_price: '', purchase_price: '', category: '', source_mode: 'inventory' });
      qc.invalidateQueries({ queryKey: ['admin-domains'] });
    } catch (err) {
      addNotification({ type: 'error', message: err.message || 'Failed to add domain.' });
    }
  };

  const deleteDomain = async (id) => {
    if (!confirm('Remove this domain from inventory?')) return;
    try {
      await adminAPI.deleteDomain(id);
      addNotification({ type: 'info', message: 'Domain removed.' });
      qc.invalidateQueries({ queryKey: ['admin-domains'] });
    } catch {
      addNotification({ type: 'error', message: 'Failed to remove domain.' });
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-text-primary">Domain Inventory</h3>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-outline text-xs flex items-center gap-1">
          {showAdd ? <><X size={12} /> Cancel</> : <><Plus size={12} /> Add Domain</>}
        </button>
      </div>

      {/* Add Domain Form */}
      {showAdd && (
        <form onSubmit={addDomain} className="card mb-4 grid grid-cols-2 gap-3">
          <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}
                 placeholder="Domain name (without TLD)" required className="input-field col-span-2 sm:col-span-1" />
          <select value={form.tld} onChange={e => setForm(f => ({...f, tld: e.target.value}))}
                  className="input-field">
            {['.eth', '.sol', '.crypto', '.nft', '.wallet', '.x', '.dao'].map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input type="number" value={form.list_price} onChange={e => setForm(f => ({...f, list_price: e.target.value}))}
                 placeholder="List price (USD)" className="input-field" />
          <input type="number" value={form.purchase_price} onChange={e => setForm(f => ({...f, purchase_price: e.target.value}))}
                 placeholder="Purchase price (USD)" className="input-field" />
          <select value={form.source_mode} onChange={e => setForm(f => ({...f, source_mode: e.target.value}))}
                  className="input-field">
            <option value="inventory">Inventory</option>
            <option value="affiliate">Affiliate</option>
            <option value="smart_purchase">Smart Purchase</option>
          </select>
          <button type="submit" className="btn-primary col-span-2">Add to Inventory</button>
        </form>
      )}

      {/* Domain list */}
      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>Domain</th>
              <th>Mode</th>
              <th>List Price</th>
              <th>Score</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(data?.domains || []).map(d => (
              <tr key={d.id}>
                <td className="font-mono text-primary text-sm">{d.full_domain}</td>
                <td><span className="badge badge-gray text-[10px]">{d.source_mode}</span></td>
                <td className="font-mono">{d.list_price ? `$${d.list_price}` : '—'}</td>
                <td className={`font-mono font-bold ${d.score >= 80 ? 'text-primary' : 'text-text-muted'}`}>{d.score || 0}</td>
                <td><span className={`badge text-[10px] ${d.status === 'listed' ? 'badge-green' : d.status === 'sold' ? 'badge-blue' : 'badge-gray'}`}>{d.status}</span></td>
                <td>
                  <button onClick={() => deleteDomain(d.id)} className="btn-danger text-xs py-1 px-2">
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
            {!data?.domains?.length && !isLoading && (
              <tr><td colSpan={6} className="text-center text-text-muted py-8">No domains in inventory</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Users Tab ────────────────────────────────────────────────
function UsersTab({ addNotification }) {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn:  adminAPI.users,
  });
  const qc = useQueryClient();

  const flagUser = async (id, flagged) => {
    try {
      await adminAPI.flagUser(id, flagged);
      addNotification({ type: flagged ? 'warning' : 'success', message: flagged ? 'User flagged.' : 'User unflagged.' });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    } catch { addNotification({ type: 'error', message: 'Failed.' }); }
  };

  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>User</th>
            <th>Wallet</th>
            <th>Role</th>
            <th>Spent</th>
            <th>Joined</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {(data?.users || []).map(u => (
            <tr key={u.id} className={u.is_flagged ? 'opacity-50' : ''}>
              <td>
                <div>
                  <p className="text-text-primary font-medium text-sm">{u.username || 'Anonymous'}</p>
                  <p className="text-[10px] text-text-muted">{u.email || ''}</p>
                </div>
              </td>
              <td className="font-mono text-xs text-text-muted">
                {u.wallet_address ? `${u.wallet_address.slice(0,6)}...${u.wallet_address.slice(-4)}` : '—'}
              </td>
              <td>
                <span className={`badge text-[10px] ${u.role === 'admin' ? 'badge-red' : 'badge-gray'}`}>
                  {u.role}
                </span>
              </td>
              <td className="font-mono text-primary">${u.total_spent || 0}</td>
              <td className="text-xs font-mono text-text-muted">
                {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}
              </td>
              <td>
                <button
                  onClick={() => flagUser(u.id, !u.is_flagged)}
                  className={`text-xs py-1 px-2 rounded border ${u.is_flagged ? 'border-primary/30 text-primary' : 'border-danger/30 text-danger'} hover:bg-current/10 transition-colors`}
                >
                  {u.is_flagged ? 'Unflag' : <Flag size={12} />}
                </button>
              </td>
            </tr>
          ))}
          {!isLoading && !data?.users?.length && (
            <tr><td colSpan={6} className="text-center text-text-muted py-8">No users yet</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// ── Settings Tab ─────────────────────────────────────────────
function SettingsTab({ addNotification }) {
  const [settings, setSettings] = useState(null);
  const [saving,   setSaving]   = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn:  adminAPI.settings,
    onSuccess: (data) => setSettings(data.settings),
  });

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await adminAPI.updateSettings(settings);
      addNotification({ type: 'success', message: 'Settings saved.' });
    } catch {
      addNotification({ type: 'error', message: 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !settings) return <div className="skeleton h-64 rounded-xl" />;

  const toggleKeys = ['auto_buy_enabled', 'affiliate_mode_default'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {Object.entries(settings).map(([key, value]) => (
        <div key={key} className="card">
          <label className="text-xs font-mono uppercase tracking-wider text-text-muted block mb-2">
            {key.replace(/_/g, ' ')}
          </label>
          {toggleKeys.includes(key) ? (
            <button
              onClick={() => setSettings(s => ({...s, [key]: s[key] === 'true' ? 'false' : 'true'}))}
              className="flex items-center gap-2"
            >
              {value === 'true'
                ? <ToggleRight size={24} className="text-primary" />
                : <ToggleLeft  size={24} className="text-text-muted" />}
              <span className={`text-sm font-mono ${value === 'true' ? 'text-primary' : 'text-text-muted'}`}>
                {value === 'true' ? 'Enabled' : 'Disabled'}
              </span>
            </button>
          ) : (
            <input
              type="text"
              value={value || ''}
              onChange={e => setSettings(s => ({...s, [key]: e.target.value}))}
              className="input-field"
            />
          )}
        </div>
      ))}

      <div className="lg:col-span-2">
        <button onClick={save} disabled={saving} className="btn-primary w-full py-3">
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>
    </div>
  );
}
