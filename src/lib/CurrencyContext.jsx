/**
 * CurrencyContext
 * ───────────────
 * Loads the currency setting from /api/settings once on app boot.
 * Provides:
 *   useCurrency() → { symbol, currency, fmt(amount) }
 *
 * Default: INR (₹)
 */
import React, { createContext, useContext, useState, useEffect } from 'react';

const CURRENCY_SYMBOLS = {
  INR: '₹', USD: '$', EUR: '€', GBP: '£',
  AUD: 'A$', JPY: '¥', CAD: 'C$', SGD: 'S$', AED: 'AED ',
};

const CurrencyContext = createContext({ symbol: '₹', currency: 'INR', fmt: (n) => `₹${Number(n || 0).toFixed(2)}` });

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState('INR');

  useEffect(() => {
    const token = localStorage.getItem('iduara_token');
    const apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:3001';
    fetch(`${apiBase}/api/settings`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.currency) setCurrency(data.currency); })
      .catch(() => {});
  }, []);

  const symbol = CURRENCY_SYMBOLS[currency] || currency + ' ';

  const fmt = (amount) => `${symbol}${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <CurrencyContext.Provider value={{ symbol, currency, fmt }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
