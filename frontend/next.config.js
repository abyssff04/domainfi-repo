// ============================================================
// FILE: frontend/next.config.js
// Tech Stack: Next.js 14
// PURPOSE: Next.js configuration — API proxying, image domains,
//          and environment variable exposure to the browser.
// ============================================================

/** @type {import('next').NextConfig} */
const nextConfig = {
  // ── Expose env vars to the browser (prefix with NEXT_PUBLIC_) ──
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  },

  // ── Image domains (for next/image optimization) ──────────────
  images: {
    domains: [
      'metadata.ens.domains',
      'assets.unstoppabledomains.com',
      'arweave.net',
      'ipfs.io',
      'cloudflare-ipfs.com',
    ],
    // Allow any HTTPS source (useful for NFT images)
    remotePatterns: [
      { protocol: 'https', hostname: '**' }
    ]
  },

  // ── API Rewrites: proxy /api/* to backend ─────────────────────
  // This avoids CORS issues during development
  async rewrites() {
    return [
      {
        source:      '/api/:path*',
        destination: `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/:path*`,
      },
    ];
  },

  // ── Experimental features ─────────────────────────────────────
  experimental: {
    serverComponentsExternalPackages: []
  },

  // ── Webpack customization ─────────────────────────────────────
  webpack: (config) => {
    // Handle crypto/stream polyfills for Web3 libraries
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs:     false,
      net:    false,
      tls:    false,
      crypto: false,
    };
    return config;
  },
};

module.exports = nextConfig;
