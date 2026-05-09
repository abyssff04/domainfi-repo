'use client';
// ============================================================
// FILE: frontend/app/profile/page.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: User profile page — view/edit profile, transactions,
//          watchlist, and stats.
// ============================================================

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { User, Edit2, Save, X, BookMarked, BarChart2, Clock, DollarSign, Globe } from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { userAPI } from '@/lib/api';
import useStore from '@/lib/store';

const TABS = ['Overview', 'Transactions', 'Watchlist'];

export default function ProfilePage() {
  const { user, isLoggedIn, addNotification } = useStore();
  const [activeTab, setActiveTab]             = useState('Overview');
  const [editing,   setEditing]               = useState(false);
  const [form,      setForm]                  = useState({ username: '', bio: '' });
  const qc = useQueryClient();

  // Fetch profile
  const { data: profileData, isLoading } = useQuery({
    queryKey: ['user-profile'],
    queryFn:  userAPI.profile,
    enabled:  isLoggedIn,
    onSuccess: (data) => {
      setForm({ username: data.user?.username || '', bio: data.user?.bio || '' });
    }
  });

  // Fetch transactions
  const { data: txData } = useQuery({
    queryKey: ['user-transactions'],
    queryFn:  userAPI.transactions,
    enabled:  isLoggedIn && activeTab === 'Transactions',
  });

  // Fetch watchlist
  const { data: watchData } = useQuery({
    queryKey: ['user-watchlist'],
    queryFn:  userAPI.watchlist,
    enabled:  isLoggedIn && activeTab === 'Watchlist',
  });

  const profile = profileData?.user;

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await userAPI.updateProfile(form);
      addNotification({ type: 'success', message: 'Profile updated!' });
      setEditing(false);
      qc.invalidateQueries({ queryKey: ['user-profile'] });
    } catch (err) {
      addNotification({ type: 'error', message: err.message || 'Update failed.' });
    }
  };

  if (!isLoggedIn) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <User size={40} className="text-text-muted" />
          <p className="font-semibold text-text-primary">Connect Your Wallet</p>
          <p className="text-text-muted text-sm">Connect your wallet to view your profile</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {/* Header */}
      <div className="page-header">
        <h1 className="page-title">My Profile</h1>
      </div>

      {/* Profile card */}
      <div className="card mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border-2 border-primary/30
                            flex items-center justify-center flex-shrink-0">
              <span className="font-display font-black text-2xl text-primary">
                {(profile?.username || 'U').slice(0, 1).toUpperCase()}
              </span>
            </div>
            <div>
              {editing ? (
                <form onSubmit={saveProfile} className="flex flex-col gap-2">
                  <input
                    value={form.username}
                    onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                    placeholder="Username"
                    className="input-field text-sm py-1.5"
                  />
                  <textarea
                    value={form.bio}
                    onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                    placeholder="Bio (optional)"
                    rows={2}
                    className="input-field text-sm resize-none py-1.5"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1">
                      <Save size={11} /> Save
                    </button>
                    <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-xs">
                      <X size={11} />
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h2 className="font-display font-bold text-xl text-text-primary">
                    {profile?.username || 'Anonymous Domainer'}
                  </h2>
                  {profile?.wallet_address && (
                    <p className="font-mono text-xs text-text-muted mt-0.5">
                      {profile.wallet_address.slice(0, 8)}...{profile.wallet_address.slice(-6)}
                    </p>
                  )}
                  {profile?.bio && (
                    <p className="text-sm text-text-secondary mt-1">{profile.bio}</p>
                  )}
                </>
              )}
            </div>
          </div>

          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="btn-ghost text-xs flex items-center gap-1"
            >
              <Edit2 size={12} /> Edit
            </button>
          )}
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-background-border">
          {[
            { label: 'Domains Bought', value: profile?.domains_bought || 0,  icon: Globe },
            { label: 'Domains Sold',   value: profile?.domains_sold   || 0,  icon: DollarSign },
            { label: 'Watchlist',      value: profile?.watchlist_count || 0, icon: BookMarked },
            { label: 'Member Since',   value: profile?.created_at ? new Date(profile.created_at).getFullYear() : '—', icon: Clock },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="text-center">
                <p className="text-lg font-bold font-mono text-primary">{s.value}</p>
                <p className="text-[11px] text-text-muted">{s.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-bar mb-4">
        {TABS.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
                  className={`tab-item ${activeTab === tab ? 'active' : ''}`}>
            {tab}
          </button>
        ))}
      </div>

      {/* Transactions */}
      {activeTab === 'Transactions' && (
        <div className="card">
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {(txData?.transactions || []).map(tx => (
                  <tr key={tx.id}>
                    <td className="font-mono text-primary text-xs">{tx.full_domain || '—'}</td>
                    <td><span className="badge badge-gray text-[10px]">{tx.tx_type}</span></td>
                    <td className="font-mono">{tx.amount ? `$${tx.amount}` : '—'}</td>
                    <td><span className={`badge text-[10px] ${tx.status === 'completed' ? 'badge-green' : 'badge-gray'}`}>{tx.status}</span></td>
                    <td className="text-xs font-mono text-text-muted">{tx.created_at ? new Date(tx.created_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
                {!txData?.transactions?.length && (
                  <tr><td colSpan={5} className="text-center text-text-muted py-8">No transactions yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Watchlist */}
      {activeTab === 'Watchlist' && (
        <div className="card">
          {(watchData?.watchlist || []).length === 0 ? (
            <div className="text-center py-8">
              <BookMarked size={28} className="text-text-muted mx-auto mb-2" />
              <p className="text-text-muted text-sm">No domains in watchlist</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {watchData.watchlist.map(item => (
                <li key={item.id} className="flex items-center justify-between py-2 border-b border-background-border last:border-0">
                  <span className="font-mono text-primary text-sm">{item.domain_name}</span>
                  <span className="text-[10px] text-text-muted font-mono">
                    {new Date(item.added_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Overview tab */}
      {activeTab === 'Overview' && (
        <div className="text-center py-8 text-text-muted">
          <BarChart2 size={28} className="mx-auto mb-2" />
          <p className="text-sm">Activity overview coming in Phase 2</p>
        </div>
      )}
    </AppShell>
  );
}
