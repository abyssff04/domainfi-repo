// ============================================================
// FILE: frontend/tailwind.config.js
// Tech Stack: Tailwind CSS + Next.js
// PURPOSE: Custom DomainFI design system.
//          Green + Black DeFi theme with full dark mode.
// ============================================================

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Tell Tailwind WHERE to look for class names (to remove unused CSS)
  content: [
    './app/**/*.{js,jsx,ts,tsx,mdx}',
    './components/**/*.{js,jsx,ts,tsx,mdx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],

  // Enable class-based dark mode (controlled by adding "dark" to <html>)
  darkMode: 'class',

  theme: {
    extend: {
      // ── DOMAINFI COLOR PALETTE ─────────────────────────────
      colors: {
        // Primary brand color: Electric Green
        primary: {
          DEFAULT: '#00FF88',
          50:  '#E6FFF5',
          100: '#CCFFEA',
          200: '#99FFD5',
          300: '#66FFC0',
          400: '#33FFAB',
          500: '#00FF88',  // ← main brand green
          600: '#00CC6D',
          700: '#009952',
          800: '#006637',
          900: '#00331B',
        },
        // Background: Deep Black
        background: {
          DEFAULT: '#080B0F',
          card:    '#0E1318',
          panel:   '#121820',
          border:  '#1A2530',
          hover:   '#1E2D3A',
        },
        // Text colors
        text: {
          primary:   '#F0F4F8',
          secondary: '#8BA4B8',
          muted:     '#4A6880',
          accent:    '#00FF88',
        },
        // Status colors
        success: '#00FF88',
        warning: '#FFB800',
        danger:  '#FF4560',
        info:    '#0096FF',
        // Chart colors
        chart: {
          1: '#00FF88',
          2: '#0096FF',
          3: '#FFB800',
          4: '#FF4560',
          5: '#B44FFF',
        }
      },

      // ── FONTS ──────────────────────────────────────────────
      // Space Mono: data/numbers (DeFi terminal feel)
      // Orbitron: display/headings (futuristic)
      // Inter: body text (readable)
      fontFamily: {
        display: ['Orbitron', 'Space Grotesk', 'monospace'],
        mono:    ['Space Mono', 'JetBrains Mono', 'monospace'],
        body:    ['Space Grotesk', 'Inter', 'sans-serif'],
      },

      // ── ANIMATIONS ─────────────────────────────────────────
      animation: {
        'glow-pulse':     'glowPulse 2s ease-in-out infinite',
        'slide-up':       'slideUp 0.3s ease-out',
        'slide-down':     'slideDown 0.3s ease-out',
        'slide-left':     'slideLeft 0.3s ease-out',
        'fade-in':        'fadeIn 0.4s ease-out',
        'scan-line':      'scanLine 3s linear infinite',
        'counter-up':     'counterUp 0.8s ease-out',
        'border-glow':    'borderGlow 2s ease-in-out infinite',
        'float':          'float 3s ease-in-out infinite',
        'shimmer':        'shimmer 2s linear infinite',
      },

      keyframes: {
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 10px rgba(0,255,136,0.3)' },
          '50%':      { boxShadow: '0 0 30px rgba(0,255,136,0.7)' },
        },
        slideUp: {
          from: { transform: 'translateY(20px)', opacity: 0 },
          to:   { transform: 'translateY(0)',    opacity: 1 },
        },
        slideDown: {
          from: { transform: 'translateY(-20px)', opacity: 0 },
          to:   { transform: 'translateY(0)',     opacity: 1 },
        },
        slideLeft: {
          from: { transform: 'translateX(100%)', opacity: 0 },
          to:   { transform: 'translateX(0)',    opacity: 1 },
        },
        fadeIn: {
          from: { opacity: 0 },
          to:   { opacity: 1 },
        },
        scanLine: {
          from: { transform: 'translateY(-100%)' },
          to:   { transform: 'translateY(100vh)' },
        },
        borderGlow: {
          '0%, 100%': { borderColor: 'rgba(0,255,136,0.3)' },
          '50%':      { borderColor: 'rgba(0,255,136,0.8)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-6px)' },
        },
        shimmer: {
          from: { backgroundPosition: '-200% 0' },
          to:   { backgroundPosition:  '200% 0' },
        }
      },

      // ── BACKGROUND GRADIENTS ───────────────────────────────
      backgroundImage: {
        'grid-pattern':    "url(\"data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%231A2530' fill-opacity='0.4'%3E%3Cpath d='M0 40L40 0H20L0 20M40 40V20L20 40'/%3E%3C/g%3E%3C/svg%3E\")",
        'dots-pattern':    "radial-gradient(circle, #1A2530 1px, transparent 1px)",
        'hero-gradient':   'linear-gradient(135deg, #080B0F 0%, #0E1318 40%, #0A1A0E 100%)',
        'card-gradient':   'linear-gradient(135deg, #0E1318 0%, #121820 100%)',
        'green-glow':      'radial-gradient(ellipse at center, rgba(0,255,136,0.15) 0%, transparent 70%)',
        'side-gradient':   'linear-gradient(180deg, #080B0F 0%, #0E1318 50%, #080B0F 100%)',
      },

      // ── BORDER RADIUS ──────────────────────────────────────
      borderRadius: {
        'xl':   '12px',
        '2xl':  '16px',
        '3xl':  '24px',
      },

      // ── BOX SHADOWS ────────────────────────────────────────
      boxShadow: {
        'green-sm':  '0 0 8px rgba(0,255,136,0.2)',
        'green-md':  '0 0 20px rgba(0,255,136,0.3)',
        'green-lg':  '0 0 40px rgba(0,255,136,0.4)',
        'card':      '0 4px 24px rgba(0,0,0,0.4)',
        'panel':     '0 8px 32px rgba(0,0,0,0.6)',
        'inner-glow': 'inset 0 0 20px rgba(0,255,136,0.05)',
      },

      // ── SCREEN BREAKPOINTS ─────────────────────────────────
      screens: {
        'xs': '375px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },

      // ── SPACING EXTENSIONS ─────────────────────────────────
      spacing: {
        '18': '4.5rem',
        '72': '18rem',
        '84': '21rem',
        '96': '24rem',
      }
    },
  },

  plugins: [],
};
