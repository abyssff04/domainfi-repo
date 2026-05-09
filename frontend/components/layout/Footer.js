'use client';
// ============================================================
// FILE: frontend/components/layout/Footer.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Professional footer with social links, platform
//          links, resources, and legal sections.
// ============================================================

import Link from 'next/link';
import {
  Send, MessageCircle, Twitter, Github, Linkedin, Link2,
  Globe, Sparkles, User, TrendingUp, Map, FileText,
  BookOpen, Code2, PenSquare, Shield, ScrollText, Cookie, AlertTriangle
} from 'lucide-react';

// ── Social links (fill in your actual URLs) ──────────────────
const SOCIAL_LINKS = [
  { icon: Send,          label: 'Telegram',  href: 'https://t.me/domainfi' },
  { icon: MessageCircle, label: 'Discord',   href: 'https://discord.gg/domainfi' },
  { icon: Twitter,       label: 'X (Twitter)', href: 'https://x.com/debugfi' },
  { icon: Github,        label: 'GitHub',    href: 'https://github.com/domainfi' },
  { icon: Linkedin,      label: 'LinkedIn',  href: 'https://linkedin.com/company/domainfi' },
  { icon: Link2,         label: 'Linktree',  href: 'https://linktr.ee/domainfi' },
];

// ── Footer link sections ─────────────────────────────────────
const FOOTER_SECTIONS = [
  {
    title: 'Platform',
    links: [
      { label: 'Marketplace',  href: '/marketplace', icon: Globe },
      { label: 'Mint NFT',     href: '/mint',        icon: Sparkles },
      { label: 'My Profile',   href: '/profile',     icon: User },
      { label: 'Trending',     href: '/trending',    icon: TrendingUp },
    ]
  },
  {
    title: 'Resources',
    links: [
      { label: 'Roadmap',    href: '/roadmap',   icon: Map },
      { label: 'Whitepaper', href: '/whitepaper',icon: FileText },
      { label: 'API Docs',   href: '/api-docs',  icon: Code2 },
      { label: 'Blog',       href: '/blog',      icon: PenSquare },
    ]
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy Policy',   href: '/privacy',     icon: Shield },
      { label: 'Terms of Service', href: '/terms',       icon: ScrollText },
      { label: 'Cookie Policy',    href: '/cookies',     icon: Cookie },
      { label: 'Disclaimers',      href: '/disclaimers', icon: AlertTriangle },
    ]
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-background-border bg-background-panel/50">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">

        {/* Top section: Brand + Social */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center
                        justify-between gap-8 mb-10">
          {/* Brand */}
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/30
                              flex items-center justify-center">
                <span className="font-display font-black text-primary text-xs">DF</span>
              </div>
              <span className="font-display font-black text-xl">
                <span className="text-primary">Domain</span>
                <span className="text-text-primary">FI</span>
              </span>
            </div>
            <p className="text-sm text-text-muted leading-relaxed">
              The premier Web3 domain trading intelligence platform.
              Discover, analyze, and profit from on-chain digital identity assets.
            </p>

            {/* Status indicator */}
            <div className="flex items-center gap-2 mt-3">
              <div className="pulse-dot w-1.5 h-1.5" />
              <span className="text-xs text-text-muted font-mono">
                All systems operational
              </span>
            </div>
          </div>

          {/* Social Links */}
          <div className="flex flex-col gap-3">
            <p className="text-xs font-mono uppercase tracking-wider text-text-muted">
              Connect
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {SOCIAL_LINKS.map(social => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-background-hover border border-background-border
                               flex items-center justify-center
                               text-text-muted hover:text-primary hover:border-primary/30
                               transition-all duration-200 hover:shadow-green-sm"
                    title={social.label}
                  >
                    <Icon size={16} />
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        {/* Green divider */}
        <div className="glow-divider mb-10" />

        {/* Link Sections Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-8 mb-10">
          {FOOTER_SECTIONS.map(section => (
            <div key={section.title}>
              <h4 className="text-xs font-mono uppercase tracking-wider
                             text-text-muted mb-4">
                {section.title}
              </h4>
              <ul className="space-y-2.5">
                {section.links.map(link => {
                  const Icon = link.icon;
                  return (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="flex items-center gap-2 text-sm text-text-secondary
                                   hover:text-primary transition-colors duration-200 group"
                      >
                        <Icon size={14} className="text-text-muted group-hover:text-primary
                                                   transition-colors flex-shrink-0" />
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Green divider */}
        <div className="glow-divider mb-6" />

        {/* Bottom bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-text-muted font-mono">
            © {year} DomainFI. All rights reserved.
            Built for the decentralized web.
          </p>
          <div className="flex items-center gap-4">
            <span className="text-xs text-text-muted font-mono">
              v1.0.0 — Phase 1 MVP
            </span>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-xs text-primary font-mono">Mainnet Ready</span>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-6 p-4 rounded-xl bg-warning/5 border border-warning/15">
          <p className="text-xs text-text-muted leading-relaxed text-center">
            <span className="text-warning font-semibold">⚠️  Risk Disclaimer: </span>
            Web3 domain trading involves significant financial risk. Domain values are highly
            speculative and volatile. This platform is not financial advice. Always conduct your
            own research (DYOR) before making any investment decisions.
          </p>
        </div>
      </div>
    </footer>
  );
}
