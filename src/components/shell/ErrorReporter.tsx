'use client';

import { useEffect } from 'react';
import { buildReport, describeRejection, isWorthReporting, type CaughtError, type ErrorReport } from '@/lib/errors';
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from '@/lib/supabase/config';

/** Short commit id of the running version (set by Vercel), when known. */
const VERSION = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;
/** No more than this many reports from one page load. */
const MAX_PER_PAGE = 5;

/**
 * Sends a short report when a page hits an error in the site's own code, so
 * bugs on lifters' phones can be found and fixed (src/lib/errors.ts says
 * what's sent and what isn't; the privacy page says so too). Straight to
 * report_client_error in Supabase with the public key (the Supabase library
 * stays unloaded), each distinct error once, at most five a page load.
 * Production with Supabase only: never in development or the e2e build.
 */
export function ErrorReporter() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !isSupabaseConfigured) return;
    const sent = new Set<string>();

    const report = (error: CaughtError) => {
      const where = { href: window.location.href, userAgent: navigator.userAgent, version: VERSION, online: navigator.onLine };
      if (!isWorthReporting(error, where)) return;
      const body: ErrorReport = buildReport(error, where);
      const key = `${body.p_kind}|${body.p_message}|${body.p_source}`;
      if (sent.has(key) || sent.size >= MAX_PER_PAGE) return;
      sent.add(key);
      void fetch(`${supabaseUrl}/rest/v1/rpc/report_client_error`, {
        method: 'POST',
        keepalive: true, // still sent if the page is closing
        headers: { apikey: supabasePublishableKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(() => {});
    };

    const onError = (e: ErrorEvent) =>
      report({ kind: 'error', message: e.message || String(e.error ?? ''), source: e.filename || null, line: e.lineno, column: e.colno, stack: e.error instanceof Error ? (e.error.stack ?? null) : null });
    const onRejection = (e: PromiseRejectionEvent) => report({ kind: 'rejection', ...describeRejection(e.reason) });

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
