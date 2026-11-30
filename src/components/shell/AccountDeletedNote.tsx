'use client';

import { useEffect, useState } from 'react';
import { useHydrated } from '@/lib/useHydrated';

/** Read once, as the page loads: deleting an account ends on "/?deleted=1". */
const deletedOnLoad = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('deleted') === '1';

/**
 * "Your account and all its data have been deleted.", on the long page after
 * the You page deletes an account. The address loses "?deleted=1" at once,
 * so a reload or a shared link doesn't say it again.
 */
export function AccountDeletedNote() {
  const hydrated = useHydrated();
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (!deletedOnLoad) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('deleted');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }, []);

  if (!hydrated || !deletedOnLoad || closed) return null;
  return (
    <div className="auth-msg ok account-deleted-note" role="status">
      <span>Your account and all its data have been deleted.</span>
      <button type="button" onClick={() => setClosed(true)} aria-label="Close">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
