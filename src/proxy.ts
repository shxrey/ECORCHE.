import { createServerClient } from '@supabase/ssr';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { HOME_FOR_LIFTERS, loginUrl, needsAccount } from '@/lib/app/routes';
import { isSupabaseConfigured, supabasePublishableKey, supabaseUrl } from '@/lib/supabase/config';

/** Next.js's cache-busting parameter on client-side page fetches: not part of the address. */
const RSC_PARAM = '_rsc';

/**
 * Runs before every page request:
 * - keeps the Supabase session fresh: an expiring access token is refreshed
 *   and the new auth cookies are written to the response;
 * - the front door: a signed-in lifter asking for "/" goes straight to Train
 *   (so the long page never flashes). Everyone else gets the long page, the
 *   whole original site. Train, Week and You, the app an account adds, send
 *   anyone who isn't signed in to the sign-in page, then back
 *   (decided 29 Nov 2026; src/lib/app/routes.ts).
 *
 * Without Supabase settings (tests, or a fresh clone) there are no accounts:
 * nothing is redirected. Data access is enforced by row-level security in
 * Postgres, not here; this only decides which page to show.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;

  let cacheHeaders: Record<string, string> = {};
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Stops CDNs from caching a response that carries someone's session.
        cacheHeaders = headers;
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Validates the token and triggers a refresh when it is close to expiry.
  const { data, error } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;
  // Supabase out of reach isn't proof of being signed out: let the page load and decide.
  const signedOut = !signedIn && !(error && isAuthRetryableFetchError(error));
  const path = request.nextUrl.pathname;

  if (signedIn && path === '/') return redirect(HOME_FOR_LIFTERS);
  if (signedOut && needsAccount(path)) {
    const search = new URLSearchParams(request.nextUrl.search);
    search.delete(RSC_PARAM);
    const query = search.toString();
    return redirect(loginUrl(path + (query ? `?${query}` : '')));
  }
  return response;

  /** A redirect that still carries any refreshed session cookies, or the refresh would be lost. */
  function redirect(to: string) {
    const target = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
    Object.entries(cacheHeaders).forEach(([key, value]) => target.headers.set(key, value));
    return target;
  }
}

export const config = {
  matcher: [
    // Pages only: skip build assets, images, videos and other static files.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webm|mp4|ico|js|css|txt|xml|json)$).*)',
  ],
};
