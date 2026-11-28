'use client';

import dynamic from 'next/dynamic';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { useUser } from '@/lib/supabase/useUser';
import { useHydrated } from '@/lib/useHydrated';
import { GuestAccount } from './GuestAccount';

function Loading() {
  return (
    <div className="auth-card">
      <p className="section-subtitle" style={{ margin: 0 }}>
        Loading…
      </p>
    </div>
  );
}

// The signed-in card needs the Supabase library: only lifters who are signed in download it.
const AccountPanel = dynamic(() => import('./AccountPanel').then((m) => m.AccountPanel), { ssr: false, loading: Loading });

/**
 * The You page's account section: the lifter's account when signed in,
 * what an account adds (and the way in) when not, or a note when accounts
 * are off. Until the page is live it shows what the server drew (the
 * server can't tell who's signed in).
 */
export function AccountSection() {
  const hydrated = useHydrated();
  const auth = useUser();
  if (!isSupabaseConfigured) {
    return (
      <div className="auth-card">
        <div className="section-eyebrow">Account</div>
        <p className="section-subtitle" style={{ margin: 0 }}>
          Accounts aren&apos;t switched on here. Your progress is saved in this browser: export a backup now and then to keep it safe.
        </p>
      </div>
    );
  }
  if (!hydrated || auth.status === 'loading') return <Loading />;
  if (auth.status === 'signed-in') return <AccountPanel />;
  return <GuestAccount />;
}
