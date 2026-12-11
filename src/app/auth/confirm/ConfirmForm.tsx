'use client';

import { useEffect, useState, type FormEvent } from 'react';

/**
 * The "Sign in" button: a plain form that posts the link's token to
 * /auth/confirm/verify, so it works before the page's script has loaded too.
 * Once pressed it can't send again (a second press would arrive with the
 * token already used, and show "link expired" after all).
 */
export function ConfirmForm({ fields }: { fields: Record<string, string | null> }) {
  const [sending, setSending] = useState(false);

  // Back on this page from the next one (the browser's page cache): the button works again.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setSending(false);
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  function onSubmit(e: FormEvent) {
    if (sending) e.preventDefault();
    else setSending(true);
  }

  return (
    <form className="auth-form" method="post" action="/auth/confirm/verify" onSubmit={onSubmit}>
      {Object.entries(fields).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <button className="auth-btn" type="submit" disabled={sending}>
        {sending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
