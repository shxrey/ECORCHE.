import { createServerClient } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/app/routes';
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from '@/lib/supabase/config';

/** The link types Supabase's email templates can send. */
const LINK_TYPES: readonly string[] = ['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change'] satisfies EmailOtpType[];

/**
 * The "Sign in" button on /auth/confirm posts here, and only here is the
 * emailed token checked, and so used up. Opening the link itself changes
 * nothing, so the link checkers that university and Microsoft mail run on
 * every link can't spend it (or the code in the same email) first.
 *
 * Verifying a token_hash works on any device or browser (unlike a PKCE code,
 * which only works in the browser that asked for it), so the link signs you
 * in wherever you open it. Then on to Train, or a same-site "next" address
 * (safeNext: never another site, not even through "/\evil.com"). A link
 * that's expired, used or incomplete goes to the sign-in page, which says so.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const field = (name: string) => {
    const value = form?.get(name);
    return typeof value === 'string' && value ? value : null;
  };
  // A relative address: a form's redirect to any other origin (even this
  // server under another name) is blocked by the CSP's form-action 'self'.
  const go = (to: string) => new NextResponse(null, { status: 303, headers: { location: to } });
  if (!isSupabaseConfigured) return go('/login');
  // Only a press on our own page counts: another site can't post someone
  // else's link here and sign a visitor into that account.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return go('/login?error=link');

  // The session cookies Supabase writes, kept for the redirect below.
  const cookies: { name: string; value: string; options: object }[] = [];
  let cacheHeaders: Record<string, string> = {};
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookies.push(...cookiesToSet);
        // Stops CDNs from caching a response that carries someone's session.
        cacheHeaders = { ...cacheHeaders, ...headers };
      },
    },
  });

  const tokenHash = field('token_hash');
  const type = field('type');
  const code = field('code');
  let signedIn = false;
  try {
    if (tokenHash && type && LINK_TYPES.includes(type)) {
      const { error } = await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
      signedIn = !error;
    } else if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      signedIn = !error;
    }
  } catch {
    signedIn = false;
  }

  const response = go(signedIn ? safeNext(field('next')) : '/login?error=link');
  cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value));
  return response;
}
