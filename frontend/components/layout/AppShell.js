'use client';
// ============================================================
// FILE: frontend/components/layout/AppShell.js
// Tech Stack: Next.js + React + Tailwind + Framer Motion
// PURPOSE: The main app wrapper used by all pages.
//          - DESKTOP: Fixed left sidebar + top header + content
//          - MOBILE: Top header + hamburger → side drawer
//          This creates the DeFi dashboard feel.
// USAGE: Wrap page content in <AppShell>...</AppShell>
// ============================================================

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Search, TrendingUp, Zap, Bot, User, Admin, Settings,
  Shield, Menu, X, ChevronRight, Sun, Moon, Bell, Wallet,
  BookMarked, Activity, Database, Globe
} from 'lucide-react';
import useStore from '@/lib/store';
import WalletButton from '@/components/wallet/WalletButton';
import Footer from '@/components/layout/Footer';

// ── Navigation items (non-admin) ─────────────────────────────
const NAV_ITEMS = [
  { href: '/dashboard',   icon: LayoutDashboard, label: 'Dashboard',   badge: null },
  { href: '/search',      icon: Search,          label: 'Search',      badge: null },
  { href: '/trending',    icon: TrendingUp,      label: 'Trending',    badge: 'Live' },
  { href: '/generator',   icon: Bot,             label: 'AI Generator',badge: 'AI' },
  { href: '/arbitrage',   icon: Zap,             label: 'Arbitrage',   badge: null },
  { href: '/marketplace', icon: Globe,           label: 'Marketplace', badge: null },
  { href: '/profile',     icon: User,            label: 'Profile',     badge: null },
];

// ── Logo Component ───────────────────────────────────────────
function Logo({ collapsed = false }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 group">
      {/* Logo icon — green hexagon */}
      <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/30
                      flex items-center justify-center flex-shrink-0
                      group-hover:bg-primary/20 transition-colors duration-200">
        <span className="font-display font-black text-primary text-xs">DF</span>
      </div>
      {!collapsed && (
        <div className="overflow-hidden">
          <span className="font-display font-black text-lg text-primary tracking-wide">
            Domain
          </span>
          <span className="font-display font-black text-lg text-text-primary tracking-wide">
            FI
          </span>
        </div>
      )}
    </Link>
  );
}

// ── Nav Item Component ───────────────────────────────────────
function NavItem({ item, active, collapsed, onClick }) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg
                  font-medium text-sm transition-all duration-200 group
                  ${active
                    ? 'bg-primary/10 text-primary'
                    : 'text-text-secondary hover:bg-background-hover hover:text-text-primary'
                  }`}
    >
      <Icon size={18} className={`flex-shrink-0
        ${active ? 'text-primary' : 'text-text-muted group-hover:text-text-secondary'}`}
      />
      {!collapsed && (
        <>
          <span className="flex-1">{item.label}</span>
          {item.badge && (
            <span className={`badge text-[10px] px-1.5 py-0.5
              ${item.badge === 'AI'   ? 'badge-purple' :
                item.badge === 'Live' ? 'badge-green'  : 'badge-blue'}`}>
              {item.badge}
            </span>
          )}
        </>
      )}
      {/* Active indicator */}
      {active && (
        <div className="absolute left-0 w-0.5 h-5 bg-primary rounded-r-full" />
      )}
    </Link>
  );
}

// ── Desktop Sidebar ──────────────────────────────────────────
function Sidebar({ collapsed, setCollapsed }) {
  const pathname  = usePathname();
  const { isAdmin, theme, toggleTheme, user } = useStore();

  return (
    <aside
      className={`fixed left-0 top-0 h-full z-30
                  bg-background-panel border-r border-background-border
                  flex flex-col transition-all duration-300
                  ${collapsed ? 'w-[72px]' : 'w-[260px]'}`}
    >
      {/* Logo area */}
      <div className="flex items-center justify-between p-4 border-b border-background-border h-16">
        <Logo collapsed={collapsed} />
        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="text-text-muted hover:text-text-primary transition-colors"
          >
            <ChevronRight size={16} className="rotate-180" />
          </button>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-0.5 relative">
        {NAV_ITEMS.map(item => (
          <div key={item.href} className="relative">
            <NavItem
              item={item}
              active={pathname === item.href || pathname.startsWith(item.href + '/')}
              collapsed={collapsed}
            />
          </div>
        ))}

        {/* Divider */}
        {!collapsed && <div className="glow-divider my-3" />}

        {/* Admin link (only shown to admins) */}
        { isAdmin && (
          <NavItem
            item={{ href: '/admin', icon: Shield, label: 'Admin Panel', badge: null }}
            active={pathname.startsWith('/admin')}
            collapsed={collapsed}
          />
        )}
      </nav>

      {/* Bottom: theme toggle + collapse */}
      <div className="p-2 border-t border-background-border space-y-1">
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="nav-item w-full text-left"
        >
          {theme === 'dark'
            ? <Sun  size={18} className="text-text-muted flex-shrink-0" />
            : <Moon size={18} className="text-text-muted flex-shrink-0" />
          }
          {!collapsed && (
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          )}
        </button>

        {/* Expand button (when collapsed) */}
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="nav-item w-full"
          >
            <ChevronRight size={18} className="text-text-muted" />
          </button>
        )}

        {/* User avatar at bottom of sidebar */}
        {user && !collapsed && (
          <Link href="/profile" className="flex items-center gap-3 px-3 py-2 rounded-lg
                         hover:bg-background-hover transition-colors group">
            <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30
                            flex items-center justify-center flex-shrink-0">
              <span className="text-primary font-mono text-xs font-bold">
                {(user.username || user.wallet_address || 'U').slice(0, 2).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-text-primary truncate">
                {user.username || 'Anonymous'}
              </p>
              <p className="text-[10px] text-text-muted truncate">
                {user.wallet_address
                  ? `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`
                  : user.email || 'No wallet'}
              </p>
            </div>
          </Link>
        )}
      </div>
    </aside>
  );
}

// ── Mobile Drawer ────────────────────────────────────────────
function MobileDrawer({ isOpen, onClose }) {
  const pathname = usePathname();
  const { isAdmin, theme, toggleTheme, user } = useStore();

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Drawer panel */}
          <motion.div
            className="drawer"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'tween', duration: 0.28 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4
                            border-b border-background-border">
              <Logo />
              <button onClick={onClose} className="text-text-muted hover:text-text-primary">
                <X size={20} />
              </button>
            </div>

            {/* Wallet status */}
            <div className="p-4 border-b border-background-border">
              <WalletButton compact />
            </div>

            {/* Nav */}
            <nav className="p-2 space-y-0.5 flex-1">
              {NAV_ITEMS.map(item => (
                <NavItem
                  key={item.href}
                  item={item}
                  active={pathname === item.href || pathname.startsWith(item.href + '/')}
                  collapsed={false}
                  onClick={onClose}
                />
              ))}

              <div className="glow-divider my-3" />

              {isAdmin && (
                <NavItem
                  item={{ href: '/admin', icon: Shield, label: 'Admin Panel', badge: null }}
                  active={pathname.startsWith('/admin')}
                  collapsed={false}
                  onClick={onClose}
                />
              )}
            </nav>

            {/* Theme */}
            <div className="p-2 border-t border-background-border mt-auto">
              <button onClick={toggleTheme} className="nav-item w-full text-left">
                {theme === 'dark'
                  ? <Sun size={18} className="text-text-muted" />
                  : <Moon size={18} className="text-text-muted" />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Top Header ───────────────────────────────────────────────
function TopHeader({ onMenuClick, sidebarCollapsed }) {
  const { notifications, isAdmin } = useStore();
  const unread = notifications.length;

  return (
    <header className={`fixed top-0 right-0 h-16 z-20
                        bg-background-panel/90 backdrop-blur-md
                        border-b border-background-border
                        flex items-center justify-between px-4
                        transition-all duration-300
                        left-0 lg:left-[260px]
                        ${sidebarCollapsed ? 'lg:left-[72px]' : 'lg:left-[260px]'}`}>

      {/* Left: Hamburger (mobile only) */}
      <button
        onClick={onMenuClick}
        className="lg:hidden text-text-muted hover:text-text-primary
                   transition-colors p-1"
      >
        <Menu size={22} />
      </button>

      {/* Center: Live indicator (desktop) */}
      <div className="hidden lg:flex items-center gap-2">
        <div className="pulse-dot" />
        <span className="text-xs font-mono text-text-muted">Live Market Data</span>
      </div>

      {/* Mobile: Logo in center */}
      <div className="lg:hidden">
        <Logo />
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Notifications */}
        <Link href="/dashboard" className="relative p-2 rounded-lg
                          text-text-muted hover:text-text-primary
                          hover:bg-background-hover transition-colors">
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4
                             bg-danger rounded-full text-[9px] font-bold
                             text-white flex items-center justify-center">
              {unread}
            </span>
          )}
        </Link>

        {/* Wallet */}
        <WalletButton compact />

        {/* Admin badge */}
        {isAdmin && (
          <Link href="/admin"
            className="hidden md:flex badge-red text-[10px] px-2 py-1">
            <Shield size={10} className="mr-1" /> ADMIN
          </Link>
        )}
      </div>
    </header>
  );
}

// ============================================================
// MAIN APP SHELL
// This is what you use in every page
// Usage: <AppShell>YOUR PAGE CONTENT HERE</AppShell>
// ============================================================
export default function AppShell({ children, fullWidth = false }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  const pathname = usePathname();
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // Close mobile drawer on ESC key
  useEffect(() => {
    const handler = (e) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="min-h-screen bg-background grid-bg">
      {/* Desktop Sidebar (hidden on mobile) */}
      <div className="hidden lg:block">
        <Sidebar
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
        />
      </div>

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      {/* Top Header */}
      <TopHeader
        onMenuClick={() => setMobileOpen(true)}
        sidebarCollapsed={sidebarCollapsed}
      />

      {/* Main Content Area */}
      <main
        className={`pt-16 min-h-screen transition-all duration-300
                    ${fullWidth ? '' : 'pb-20'}
                    lg:pl-[260px]
                    ${sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[260px]'}`}
      >
        <div className={`h-full ${fullWidth ? '' : 'max-w-7xl mx-auto px-4 md:px-6 py-6'}`}>
          {children}
        </div>

        {/* Footer — only shown on non-dashboard pages */}
        <Footer />
      </main>
    </div>
  );
}
