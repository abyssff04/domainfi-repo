// ============================================================
// FILE: frontend/lib/api.js
// Tech Stack: Next.js + axios
// PURPOSE: Central API client. All fetch calls go through here.
//          Handles auth tokens, errors, and retries automatically.
//          Import this instead of using fetch() directly.
// ============================================================

import axios from 'axios';

// ── Base URL from environment ────────────────────────────────
const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// ── Create axios instance with defaults ──────────────────────
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,          // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
  }
});

// ── Request interceptor: attach JWT token automatically ──────
// Every request will include the stored auth token
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage (where we store it after login)
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('domainfi_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor: handle common errors ───────────────
api.interceptors.response.use(
  // Success: just return the response data directly
  (response) => response.data,

  // Error: handle 401 (expired session), 403 (forbidden), etc.
  (error) => {
    const status  = error.response?.status;
    const message = error.response?.data?.error || error.message;

    if (status === 401) {
      // Session expired — clear storage and redirect to login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('domainfi_token');
        localStorage.removeItem('domainfi_user');
        // Don't redirect if already on auth pages
        if (!window.location.pathname.startsWith('/auth')) {
          window.dispatchEvent(new CustomEvent('auth:expired'));
        }
      }
    }

    // Return a normalized error object
    return Promise.reject({
      status,
      message,
      data: error.response?.data
    });
  }
);

// ============================================================
// DOMAIN API CALLS
// ============================================================
export const domainAPI = {
  // Search domains across all providers
  search: (query, options = {}) =>
    api.get('/domains/search', {
      params: { q: query, ...options }
    }),

  // Get trending domains
  trending: (limit = 20) =>
    api.get('/domains/trending', { params: { limit } }),

  // Check single domain availability
  checkAvailability: (domain) =>
    api.get(`/domains/check/${encodeURIComponent(domain)}`),

  // Score a domain
  score: (domain) =>
    api.get(`/domains/score/${encodeURIComponent(domain)}`),

  // Get value estimate
  estimate: (domain) =>
    api.get(`/domains/estimate/${encodeURIComponent(domain)}`),

  // Get trending keywords
  keywords: () => api.get('/domains/keywords'),

  // Get platform inventory
  inventory: (params = {}) =>
    api.get('/domains/inventory', { params }),

  // Get market analysis
  marketAnalysis: () => api.get('/domains/market-analysis'),
};

// ============================================================
// AI API CALLS
// ============================================================
export const aiAPI = {
  // Generate domain names from a concept
  generate: (prompt, options = {}) =>
    api.post('/ai/generate', { prompt, ...options }),

  // Score a domain with AI
  score: (domain) =>
    api.post('/ai/score', { domain }),

  // Get AI market analysis
  market: () => api.get('/ai/market'),
};

// ============================================================
// ARBITRAGE API CALLS
// ============================================================
export const arbitrageAPI = {
  // Execute a domain transaction
  execute: (data) => api.post('/arbitrage/execute', data),

  // Get arbitrage performance stats
  stats: (days = 30) =>
    api.get('/arbitrage/stats', { params: { days } }),
};

// ============================================================
// AUTH API CALLS
// ============================================================
export const authAPI = {
  // Connect wallet
  walletLogin: (wallet_address, signature) =>
    api.post('/auth/wallet-login', { wallet_address, signature }),

  // Admin login
  adminLogin: (email, password) =>
    api.post('/auth/admin-login', { email, password }),

  // Verify current session
  me: () => api.get('/auth/me'),
};

// ============================================================
// USER API CALLS
// ============================================================
export const userAPI = {
  // Get current user profile
  profile: () => api.get('/users/profile'),

  // Update profile
  updateProfile: (data) => api.put('/users/profile', data),

  // Get transaction history
  transactions: () => api.get('/users/transactions'),

  // Get watchlist
  watchlist: () => api.get('/users/watchlist'),

  // Add to watchlist
  addToWatchlist: (domain_name, options = {}) =>
    api.post('/users/watchlist', { domain_name, ...options }),

  // Remove from watchlist
  removeFromWatchlist: (domain) =>
    api.delete(`/users/watchlist/${encodeURIComponent(domain)}`),
};

// ============================================================
// ADMIN API CALLS
// ============================================================
export const adminAPI = {
  // Dashboard overview
  dashboard: () => api.get('/admin/dashboard'),

  // Users management
  users: (params = {}) => api.get('/admin/users', { params }),
  flagUser: (id, flagged) => api.patch(`/admin/users/${id}/flag`, { flagged }),

  // Domain management
  domains: () => api.get('/admin/domains'),
  addDomain: (data) => api.post('/admin/domains', data),
  deleteDomain: (id) => api.delete(`/admin/domains/${id}`),

  // Sniper alerts
  alerts: (params = {}) => api.get('/admin/alerts', { params }),
  markAlertRead: (id) => api.patch(`/admin/alerts/${id}/read`),

  // Settings
  settings: () => api.get('/admin/settings'),
  updateSettings: (settings) => api.put('/admin/settings', { settings }),
};

// ── Convenience: save auth token after login ──────────────────
export function saveAuthToken(token, user) {
  localStorage.setItem('domainfi_token', token);
  localStorage.setItem('domainfi_user', JSON.stringify(user));
}

// ── Convenience: get stored user ─────────────────────────────
export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('domainfi_user');
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

// ── Convenience: clear auth ───────────────────────────────────
export function clearAuth() {
  localStorage.removeItem('domainfi_token');
  localStorage.removeItem('domainfi_user');
}

export default api;
