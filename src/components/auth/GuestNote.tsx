'use client';

import type { ReactNode } from 'react';
import { useUser } from '@/lib/supabase/useUser';
import { useHydrated } from '@/lib/useHydrated';
import { SignInLink } from './SignInLink';

/**
 * A line in the page for a visitor who isn't signed in (Week): where their
 * log is kept, and the way to keep it safer. Part of the page rather than a
 * pop-up, so it's always there and never in the way. Nothing for signed-in
 * lifters, or when accounts are off.
 */
export function GuestNote({ children, cta = 'Sign in to sync' }: { children: ReactNode; cta?: string }) {
  const hydrated = useHydrated();
  const auth = useUser();
  if (!hydrated || auth.status !== 'signed-out') return null;
  return (
    <p className="guest-note">
      <span className="dot" aria-hidden="true" />
      <span className="guest-note-text">{children}</span>
      <SignInLink className="guest-note-link">{cta} →</SignInLink>
    </p>
  );
}
