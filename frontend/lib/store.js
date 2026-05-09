// ============================================================
// FILE: frontend/lib/store.js
// Tech Stack: Zustand (React state manager)
// PURPOSE: Global app state — user session, theme, UI state.
//          Zustand is like a simpler Redux. No boilerplate.
//          Usage: const { user, setUser } = useStore();
// ============================================================

import { create } from 'zustand';
import { getStoredUser, clearAuth } from './api';

// ── MAIN APP STORE ───────────────────────────────────────────
const useStore = create((set, get) => ({

  // ── Authentication ─────────────────────────────────────────
  user:        null,
  isLoggedIn:  false,
  isAdmin:     false,

  // Initialize from localStorage on app start
  initAuth: () => {
    const user = getStoredUser();
    if (user) {
      set({
        user,
        isLoggedIn: true,
        isAdmin:    user.role === 'admin'
      });
    }
  },

  setUser: (user) => set({
    user,
    isLoggedIn: !!user,
    isAdmin:    user?.role === 'admin'
  }),

  logout: () => {
    clearAuth();
    set({ user: null, isLoggedIn: false, isAdmin: false });
  },

  // ── Theme ──────────────────────────────────────────────────
  // Default: dark mode (DeFi aesthetic)
  theme: 'dark',

  toggleTheme: () => {
    const newTheme = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: newTheme });

    // Apply to DOM
    if (typeof document !== 'undefined') {
      if (newTheme === 'light') {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      }
      localStorage.setItem('domainfi_theme', newTheme);
    }
  },

  initTheme: () => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('domainfi_theme') || 'dark';
    set({ theme: saved });
    if (saved === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.add('dark');
    }
  },

  // ── Mobile UI state ────────────────────────────────────────
  isMobileDrawerOpen:  false,
  isBottomSheetOpen:   false,
  bottomSheetContent:  null, // 'filters' | 'tools' | 'domain-detail'

  setMobileDrawer: (open) => set({ isMobileDrawerOpen: open }),
  toggleMobileDrawer: () => set(s => ({ isMobileDrawerOpen: !s.isMobileDrawerOpen })),

  openBottomSheet: (content) => set({ isBottomSheetOpen: true, bottomSheetContent: content }),
  closeBottomSheet: () => set({ isBottomSheetOpen: false, bottomSheetContent: null }),

  // ── Wallet connection ──────────────────────────────────────
  walletAddress:   null,
  walletConnected: false,
  walletChain:     null,

  setWallet: (address, chain) => set({
    walletAddress:   address,
    walletConnected: !!address,
    walletChain:     chain || null
  }),

  disconnectWallet: () => set({
    walletAddress:   null,
    walletConnected: false,
    walletChain:     null
  }),

  // ── Domain search state ────────────────────────────────────
  searchQuery:   '',
  searchResults: [],
  searchLoading: false,

  setSearchQuery:   (q) => set({ searchQuery: q }),
  setSearchResults: (r) => set({ searchResults: r }),
  setSearchLoading: (l) => set({ searchLoading: l }),

  // ── Notifications ──────────────────────────────────────────
  notifications: [],

  addNotification: (notification) => {
    const id = Date.now();
    const notif = { id, ...notification, timestamp: new Date() };
    set(s => ({ notifications: [notif, ...s.notifications].slice(0, 10) }));

    // Auto-remove after 5 seconds
    setTimeout(() => {
      set(s => ({ notifications: s.notifications.filter(n => n.id !== id) }));
    }, 5000);
  },

  removeNotification: (id) =>
    set(s => ({ notifications: s.notifications.filter(n => n.id !== id) })),

  // ── Watchlist ──────────────────────────────────────────────
  watchlist: [],
  setWatchlist: (items) => set({ watchlist: items }),
  addToWatchlist: (domain) =>
    set(s => ({ watchlist: [...s.watchlist, domain] })),
  removeFromWatchlist: (domain) =>
    set(s => ({ watchlist: s.watchlist.filter(d => d !== domain) })),

  // ── Active domain (for detail view) ───────────────────────
  activeDomain: null,
  setActiveDomain: (domain) => set({ activeDomain: domain }),
}));

// ── ADMIN-SPECIFIC STORE ─────────────────────────────────────
export const useAdminStore = create((set) => ({
  stats:       null,
  alerts:      [],
  unreadCount: 0,

  setStats:   (s)    => set({ stats: s }),
  setAlerts:  (a)    => set({ alerts: a, unreadCount: a.filter(x => !x.is_read).length }),
  markRead:   (id)   => set(s => ({
    alerts:      s.alerts.map(a => a.id === id ? { ...a, is_read: true } : a),
    unreadCount: Math.max(0, s.unreadCount - 1)
  })),
}));

export default useStore;
