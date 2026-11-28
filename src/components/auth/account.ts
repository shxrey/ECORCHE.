'use client';

import { useEffect, useState } from 'react';
import { loadSupabase } from '@/lib/supabase/load';
import type { AuthState } from '@/lib/supabase/useUser';
import type { SyncState } from '@/lib/sync/status';

/**
 * The signed-in lifter's name for the account buttons (the long page's pill,
 * the app's sidebar): their username if they picked one, else the part of
 * their email before the @. Empty when nobody is signed in.
 */
export function useAccountName(auth: AuthState): string {
  const userId = auth.status === 'signed-in' ? auth.user.id : null;
  // Keyed by user so a sign-out/sign-in as someone else never shows a stale name.
  const [profileName, setProfileName] = useState<{ userId: string; username: string | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    // Signed in, so the client library is already loaded (or loading).
    loadSupabase()
      .then((supabase) => supabase?.from('profiles').select('username').eq('id', userId).single())
      .then((result) => {
        if (!cancelled && result) setProfileName({ userId, username: result.data?.username ?? null });
      })
      .catch(() => {
        /* no username: fall back to the email name */
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (auth.status !== 'signed-in') return '';
  return (profileName?.userId === auth.user.id && profileName.username) || (auth.user.email ?? 'Account').split('@')[0];
}

/** What the sync dot means, in words (tooltips and screen readers). */
export function syncLabel({ status, pending }: SyncState): string {
  const waiting = pending ? ` (${pending} change${pending === 1 ? '' : 's'} waiting)` : '';
  switch (status) {
    case 'synced':
      return 'All changes saved to your account';
    case 'syncing':
      return 'Syncing…';
    case 'offline':
      return `Offline: saved on this device, will sync when you're back online${waiting}`;
    case 'error':
      return `Sync paused: saved on this device, retrying soon${waiting}`;
    default:
      return 'Account';
  }
}
