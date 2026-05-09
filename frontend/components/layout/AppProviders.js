'use client';
// ============================================================
// FILE: frontend/components/layout/AppProviders.js
// Tech Stack: Next.js + React + Zustand + React Query
// PURPOSE: Client-side providers wrapper. Sets up:
//          1. React Query (server state / API cache)
//          2. Zustand store initialization (auth + theme)
//          3. Toast notification renderer
//          4. Session expiry listener
// NOTE: 'use client' is needed because providers use hooks
// ============================================================

import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import useStore from '@/lib/store';
import { clearAuth } from '@/lib/api';

// Create React Query client — shared across the entire app
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:     1000 * 60 * 5,  // data is "fresh" for 5 minutes
      gcTime:        1000 * 60 * 30, // keep unused data for 30 min
      retry:         2,               // retry failed requests twice
      refetchOnWindowFocus: false,    // don't refetch when tab gets focus
    },
  },
});

// ── Toast Notification Component ─────────────────────────────
function Toast({ notification, onRemove }) {
  const icons = {
    success: <CheckCircle size={18} className="text-primary flex-shrink-0" />,
    error:   <XCircle    size={18} className="text-danger  flex-shrink-0" />,
    warning: <AlertTriangle size={18} className="text-warning flex-shrink-0" />,
    info:    <Info       size={18} className="text-info    flex-shrink-0" />,
  };

  const colors = {
    success: 'border-primary/30 bg-primary/5',
    error:   'border-danger/30  bg-danger/5',
    warning: 'border-warning/30 bg-warning/5',
    info:    'border-info/30    bg-info/5',
  };

  const type = notification.type || 'info';

  return (
    <motion.div
      initial={{ opacity: 0, x: 100, scale: 0.95 }}
      animate={{ opacity: 1, x: 0,   scale: 1 }}
      exit={{    opacity: 0, x: 100,  scale: 0.95 }}
      className={`flex items-start gap-3 p-4 rounded-xl border
                  ${colors[type]} backdrop-blur-sm shadow-panel
                  min-w-[300px] max-w-[400px]`}
    >
      {icons[type]}
      <div className="flex-1 min-w-0">
        {notification.title && (
          <p className="font-semibold text-text-primary text-sm mb-0.5">
            {notification.title}
          </p>
        )}
        <p className="text-text-secondary text-sm leading-relaxed">
          {notification.message}
        </p>
      </div>
      <button
        onClick={() => onRemove(notification.id)}
        className="text-text-muted hover:text-text-primary transition-colors flex-shrink-0 mt-0.5"
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}

// ── Notification Container ────────────────────────────────────
function NotificationSystem() {
  const { notifications, removeNotification } = useStore();

  return (
    // Fixed to top-right corner, above everything else (z-50)
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-3 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {notifications.map(notif => (
          <div key={notif.id} className="pointer-events-auto">
            <Toast notification={notif} onRemove={removeNotification} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ── Main Providers Component ──────────────────────────────────
export default function AppProviders({ children }) {
  const { initAuth, initTheme, addNotification, logout } = useStore();

  // Initialize auth and theme on mount (client-side only)
  useEffect(() => {
    initAuth();  // Load user from localStorage
    initTheme(); // Apply saved theme (dark/light)

    // Listen for session expiry events
    const handleExpiry = () => {
      logout();
      addNotification({
        type:    'warning',
        title:   'Session Expired',
        message: 'Please reconnect your wallet to continue.'
      });
    };

    window.addEventListener('auth:expired', handleExpiry);
    return () => window.removeEventListener('auth:expired', handleExpiry);
  }, []);

  return (
    // QueryClientProvider makes React Query available in all components
    <QueryClientProvider client={queryClient}>
      {children}
      {/* Toast notifications rendered on top of everything */}
      <NotificationSystem />
    </QueryClientProvider>
  );
}
