'use client';
// ============================================================
// FILE: frontend/components/wallet/WalletButton.js
// Tech Stack: Next.js + React + Tailwind
// PURPOSE: Wallet connect/disconnect button. Simulates a real
//          wallet connection for MVP (real WalletConnect in
//          production). Shows wallet address when connected.
// ============================================================

import { useState } from 'react';
import { Wallet, ChevronDown, Copy, LogOut, ExternalLink, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import useStore from '@/lib/store';
import { authAPI, saveAuthToken } from '@/lib/api';

export default function WalletButton({ compact = false }) {
  const { walletAddress, walletConnected, setWallet, disconnectWallet, setUser, addNotification } = useStore();
  const [isConnecting, setIsConnecting] = useState(false);
  const [showMenu,     setShowMenu]     = useState(false);
  const [copied,       setCopied]       = useState(false);

  // ── Connect wallet ──────────────────────────────────────────
  const handleConnect = async () => {
    setIsConnecting(true);

    try {
      // ── REAL WALLET CONNECTION (use this in production) ─────
      // Uncomment when you have WalletConnect or ethers.js set up:
      //
      // if (typeof window.ethereum !== 'undefined') {
      //   const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      //   const address = accounts[0];
      //   setWallet(address, 'ethereum');
      //   const { token, user } = await authAPI.walletLogin(address);
      //   saveAuthToken(token, user);
      //   setUser(user);
      // }

      // ── MVP SIMULATION ──────────────────────────────────────
      // Generates a realistic-looking wallet address for demo
      const mockAddress = '0x' + Array.from({ length: 40 },
        () => Math.floor(Math.random() * 16).toString(16)
      ).join('');

      // Simulate API delay
      await new Promise(r => setTimeout(r, 1200));

      setWallet(mockAddress, 'ethereum');

      // Login to backend
      const data = await authAPI.walletLogin(mockAddress).catch(() => null);
      if (data?.token) {
        saveAuthToken(data.token, data.user);
        setUser(data.user);
      }

      addNotification({
        type:    'success',
        title:   'Wallet Connected',
        message: `${mockAddress.slice(0, 6)}...${mockAddress.slice(-4)} connected successfully.`
      });

    } catch (err) {
      addNotification({
        type:    'error',
        title:   'Connection Failed',
        message: err.message || 'Could not connect wallet. Please try again.'
      });
    } finally {
      setIsConnecting(false);
    }
  };

  // ── Disconnect wallet ───────────────────────────────────────
  const handleDisconnect = () => {
    disconnectWallet();
    setShowMenu(false);
    addNotification({
      type:    'info',
      message: 'Wallet disconnected.'
    });
  };

  // ── Copy address ────────────────────────────────────────────
  const copyAddress = () => {
    navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Truncate address for display ────────────────────────────
  const short = walletAddress
    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
    : '';

  // ── Not connected ────────────────────────────────────────────
  if (!walletConnected) {
    return (
      <button
        onClick={handleConnect}
        disabled={isConnecting}
        className={`wallet-btn ${isConnecting ? 'opacity-70 cursor-wait' : ''} ${compact ? 'text-xs px-3 py-1.5' : ''}`}
      >
        {isConnecting ? (
          <>
            <span className="w-3 h-3 rounded-full border-2 border-primary
                             border-t-transparent animate-spin" />
            <span className={compact ? 'hidden sm:inline' : ''}>
              Connecting...
            </span>
          </>
        ) : (
          <>
            <Wallet size={compact ? 14 : 16} />
            <span className={compact ? 'hidden sm:inline' : ''}>
              Connect Wallet
            </span>
          </>
        )}
      </button>
    );
  }

  // ── Connected: show address + dropdown menu ──────────────────
  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        className={`wallet-btn relative ${compact ? 'text-xs px-3 py-1.5' : ''}`}
      >
        {/* Green dot */}
        <span className="w-2 h-2 rounded-full bg-primary animate-pulse flex-shrink-0" />
        <span className="font-mono">{short}</span>
        <ChevronDown size={12} className={`transition-transform ${showMenu ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown menu */}
      <AnimatePresence>
        {showMenu && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowMenu(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0,  scale: 1 }}
              exit={{    opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 z-50
                         bg-background-panel border border-background-border
                         rounded-xl shadow-panel min-w-[200px] overflow-hidden"
            >
              {/* Address display */}
              <div className="px-4 py-3 border-b border-background-border">
                <p className="text-[10px] text-text-muted font-mono mb-1 uppercase tracking-wider">
                  Connected Wallet
                </p>
                <p className="text-sm font-mono text-text-primary break-all">
                  {walletAddress?.slice(0, 10)}...{walletAddress?.slice(-8)}
                </p>
              </div>

              {/* Actions */}
              <div className="p-1">
                <button
                  onClick={copyAddress}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
                             text-sm text-text-secondary hover:text-text-primary
                             hover:bg-background-hover transition-colors"
                >
                  {copied ? <CheckCircle size={14} className="text-primary" /> : <Copy size={14} />}
                  {copied ? 'Copied!' : 'Copy Address'}
                </button>

                <a
                  href={`https://etherscan.io/address/${walletAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
                             text-sm text-text-secondary hover:text-text-primary
                             hover:bg-background-hover transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  <ExternalLink size={14} />
                  View on Etherscan
                </a>

                <button
                  onClick={handleDisconnect}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg
                             text-sm text-danger hover:bg-danger/10
                             transition-colors"
                >
                  <LogOut size={14} />
                  Disconnect
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
