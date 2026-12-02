import { useCallback, useEffect, useState } from 'react';
import { getAttribution } from '../attribution';
import { readConsent, trackConversion } from '../ads';

// Set by the Lenten landing page (server/seo.js) after it creates an account.
export const NEW_SIGNUP_KEY = 'tm-new-signup';

export function useAccount() {
  const [user, setUser] = useState(null);
  const [premium, setPremium] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState('inactive');
  const [periodEnd, setPeriodEnd] = useState(null);
  const [cardNeeded, setCardNeeded] = useState(false);
  // "Любими": ids of the recipes this account saved, newest first.
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' });
      if (!response.ok) throw new Error(`Session request failed: ${response.status}`);
      const data = await response.json();
      setUser(data.user || null);
      setPremium(Boolean(data.premium));
      setSubscriptionStatus(data.subscriptionStatus || 'inactive');
      setPeriodEnd(data.currentPeriodEnd || null);
      setCardNeeded(Boolean(data.cardNeeded));
      setFavorites(Array.isArray(data.favorites) ? data.favorites : []);
      return data;
    } catch (refreshError) {
      console.error(refreshError);
      setUser(null);
      setPremium(false);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const authenticate = useCallback(async (path, payload) => {
    setActionLoading(true);
    setError('');
    try {
      const response = await fetch(path, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, attribution: getAttribution() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Входът не беше потвърден.');
      // A new account counts as a Google Ads sign-up (the 7-day trial needs no card).
      // The user id is the transaction id, so the trial start later does not count twice.
      // "Continue with Google" says created: true for a new account.
      if ((path === '/api/auth/register' || data.created) && data.user?.id) {
        await trackConversion('trial_started', { transactionId: data.user.id });
      }
      await refresh();
      return data;
    } catch (authError) {
      setError(authError.message);
      return false;
    } finally {
      setActionLoading(false);
    }
  }, [refresh]);

  const logout = useCallback(async () => {
    setActionLoading(true);
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setUser(null);
    setPremium(false);
    setSubscriptionStatus('inactive');
    setPeriodEnd(null);
    setCardNeeded(false);
    setFavorites([]);
    setActionLoading(false);
  }, []);

  // Saves or removes a recipe at once on screen; the server's list then replaces it.
  const setFavorite = useCallback(async (id, saved) => {
    setFavorites((list) => (saved ? [id, ...list.filter((item) => item !== id)] : list.filter((item) => item !== id)));
    try {
      const response = await fetch('/api/auth/me', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: id, saved }),
      });
      const data = await response.json();
      if (response.ok && Array.isArray(data.favorites)) setFavorites(data.favorites);
    } catch (favoriteError) {
      console.error(favoriteError);
    }
  }, []);

  const openBilling = useCallback(async (path, payload) => {
    setActionLoading(true);
    setError('');
    try {
      const response = await fetch(path, {
        method: 'POST',
        credentials: 'include',
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Stripe страницата не можа да се отвори.');
      if (path === '/api/billing/checkout') await trackConversion('checkout_start');
      window.location.assign(data.url);
    } catch (billingError) {
      setError(billingError.message);
      setActionLoading(false);
    }
  }, []);

  return {
    user,
    premium,
    subscriptionStatus,
    periodEnd,
    cardNeeded,
    favorites,
    setFavorite,
    loading,
    actionLoading,
    error,
    login: (credentials) => authenticate('/api/auth/login', credentials),
    register: (details) => authenticate('/api/auth/register', details),
    // Resolves to { user, created } or false.
    google: (credential) => authenticate('/api/auth/session', { credential }),
    logout,
    refresh,
    subscribe: (plan) => openBilling('/api/billing/checkout', {
      plan, attribution: getAttribution(), consent: readConsent() || undefined,
    }),
    manageBilling: () => openBilling('/api/billing/portal'),
  };
}
