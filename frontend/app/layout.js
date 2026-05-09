// ============================================================
// FILE: frontend/app/layout.js
// Tech Stack: Next.js 14 (App Router)
// PURPOSE: Root layout. Wraps every page. Sets fonts, meta
//          tags, providers, and the global notification system.
// ============================================================

import { Inter } from 'next/font/google';
import '../styles/globals.css';
import AppProviders from '@/components/layout/AppProviders';

const inter = Inter({ subsets: ['latin'] });

// ── SEO metadata ─────────────────────────────────────────────
export const metadata = {
  title: {
    default:  'DomainFI — Web3 Domain Trading Intelligence',
    template: '%s | DomainFI',
  },
  description: 'Discover, analyze, and trade Web3 domains as premium financial assets. AI-powered domain intelligence, arbitrage execution, and on-chain identity management.',
  keywords: ['Web3 domains', 'ENS', '.eth', 'NFT domains', 'domain trading', 'DeFi', 'crypto names'],
  authors:    [{ name: 'DomainFI' }],
  creator:    'DomainFI',
  // metadataBase tells Next.js the base URL for resolving OG images etc.
  metadataBase: new URL('https://domainfi.io'),

  openGraph: {
    type:        'website',
    locale:      'en_US',
    url:         'https://domainfi.io',
    siteName:    'DomainFI',
    title:       'DomainFI — Web3 Domain Trading Intelligence',
    description: 'Premium Web3 domain discovery, valuation, and arbitrage platform.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'DomainFI' }],
  },

  twitter: {
    card:        'summary_large_image',
    title:       'DomainFI',
    description: 'Web3 Domain Trading Intelligence Platform',
    images:      ['/og-image.png'],
    creator:     '@DomainFI',
  },

  icons: {
    icon:     '/favicon.ico',
    apple:    '/apple-touch-icon.png',
    shortcut: '/favicon-16x16.png',
  },

  manifest: '/site.webmanifest',
};

// ── Viewport export (Next.js 14 requires themeColor here, NOT in metadata) ──
// This is what was causing ALL those terminal warnings.
export const viewport = {
  themeColor: '#00FF88',
  width:      'device-width',
  initialScale: 1,
};

// ── Root Layout Component ─────────────────────────────────────
export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${inter.className} bg-background text-text-primary antialiased`}>
        <AppProviders>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}