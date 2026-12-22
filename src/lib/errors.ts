/**
 * Error reports from phones (redesign step 3): which errors are worth
 * sending, and what goes in one. ErrorReporter sends them to
 * report_client_error (supabase/migrations/0006_client_errors.sql; since
 * 0008 a repeat of a stored error only adds to its count), which keeps them
 * 30 days. A report holds no account, email or address beyond
 * the page's path: the privacy page says exactly what's in one.
 */

/** The arguments of report_client_error, by name. */
export interface ErrorReport {
  p_kind: 'error' | 'rejection';
  p_message: string;
  p_source: string | null;
  p_stack: string | null;
  p_page: string;
  p_user_agent: string;
  p_app_version: string | null;
}

export interface CaughtError {
  kind: 'error' | 'rejection';
  message: string;
  /** The script it happened in, and where. */
  source?: string | null;
  line?: number | null;
  column?: number | null;
  stack?: string | null;
}

export interface Where {
  /** location.href */
  href: string;
  userAgent: string;
  /** Short commit id, when known. */
  version?: string | null;
  online: boolean;
}

const NOISE = [
  /^Script error\.?$/i, // another site's script: the browser hides the details
  /ResizeObserver loop/i, // a harmless browser warning
  /^AbortError\b|aborted/i, // a request we cancelled on purpose
];
const EXTENSION = /(chrome|moz|safari(-web)?|ms-browser)-extension:\/\//i;
const NETWORK = /Failed to fetch|Load failed|NetworkError|network error|ChunkLoadError|Loading chunk/i;

/**
 * Worth sending: an error in this site's own code. Not browser extensions,
 * other sites' scripts, harmless browser warnings, or network failures while
 * the phone is offline (the app works offline on purpose).
 */
export function isWorthReporting(error: CaughtError, where: Where): boolean {
  const message = error.message.trim();
  // An exception can quote the document URL in its message, source or stack.
  if ([message, error.source, error.stack].some(text => text?.includes('#routine='))) return false;
  if (!message || NOISE.some((pattern) => pattern.test(message))) return false;
  if (EXTENSION.test(error.source ?? '') || EXTENSION.test(error.stack ?? '')) return false;
  const origin = new URL(where.href).origin;
  if (error.source && /^https?:/i.test(error.source) && !error.source.startsWith(origin)) return false;
  if (!where.online && NETWORK.test(message)) return false;
  return true;
}

/** Shorter and without the site's address: "/_next/static/chunks/a.js:1:200". */
const local = (text: string, origin: string) => text.split(origin).join('');

export function buildReport(error: CaughtError, where: Where): ErrorReport {
  const url = new URL(where.href);
  const source = error.source ? `${local(error.source, url.origin)}${error.line ? `:${error.line}:${error.column ?? 0}` : ''}` : null;
  return {
    p_kind: error.kind,
    p_message: error.message.trim().slice(0, 500),
    p_source: source?.slice(0, 300) ?? null,
    p_stack: error.stack ? local(error.stack, url.origin).slice(0, 2000) : null,
    p_page: url.pathname.slice(0, 200), // never the query string or the #day
    p_user_agent: where.userAgent.slice(0, 300),
    p_app_version: where.version ?? null,
  };
}

/** What a rejected promise was rejected with, as a message and stack. */
export function describeRejection(reason: unknown): { message: string; stack: string | null } {
  if (reason instanceof Error) return { message: `${reason.name}: ${reason.message}`, stack: reason.stack ?? null };
  if (typeof reason === 'string') return { message: reason, stack: null };
  try {
    return { message: JSON.stringify(reason) ?? String(reason), stack: null };
  } catch {
    return { message: String(reason), stack: null };
  }
}
