'use client';

import type { ReactNode } from 'react';
import { FULL_ACCESS_CTA } from '@/content/nudges';
import { useUser } from '@/lib/supabase/useUser';
import { useHydrated } from '@/lib/useHydrated';
import { SignInLink } from './SignInLink';

/**
 * A line in the page for a visitor who isn't signed in (under the long
 * page's tracker): where their log is kept, and what full access adds. Part of the page rather than a
 * pop-up, so it's always there and never in the way. Nothing for signed-in
 * lifters, or when accounts are off.
 */
export function GuestNote({ children, cta = FULL_ACCESS_CTA }: { children: ReactNode; cta?: string }) {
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
