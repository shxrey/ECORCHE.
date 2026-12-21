/**
 * Where each visitor may go (src/proxy.ts sends them; the app frame checks
 * again in the browser):
 * - "/" is the long page, the front door for everyone who isn't signed in:
 *   the whole original site, all of it working without an account (the log
 *   is saved in this browser). Signed-in lifters go straight to Train.
 * - The app is what an account adds ("full access", with backup and sync):
 *   Train, Week and You need one. Program and Learn stay open, a preview of
 *   it. Decided 29 Nov 2026; the long page's reminders say so
 *   (src/components/app/AccountNudge.tsx).
 *
 * Pure functions, so they're tested without a browser (routes.test.ts).
 */

/** The app pages that need an account. */
export const ACCOUNT_PAGES = ['/train', '/week', '/you'] as const;

/** Where a signed-in lifter lands: "/" and the sign-in page both send them here. */
export const HOME_FOR_LIFTERS = '/train';

/** True for "/train", "/week", "/you" (and anything under them). */
export function needsAccount(pathname: string): boolean {
  return ACCOUNT_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

const SAME_SITE = 'https://same-site.invalid';

/**
 * A "next" address from a link or the sign-in page, only if it stays on this
 * site ("/train", "/week?x=1#pushB"). Anything that would leave it
 * ("//evil.com", "/\\evil.com", "https://…") or isn't an address falls back.
 */
export function safeNext(next: string | null | undefined, fallback: string = HOME_FOR_LIFTERS): string {
  if (!next || !next.startsWith('/')) return fallback;
  try {
    // Parsing settles what a browser would make of it: "/\\evil.com" is "//evil.com" to a browser.
    const url = new URL(next, SAME_SITE);
    if (url.origin !== SAME_SITE) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/** The sign-in page, coming back to `next` afterwards: "/login?next=%2Fweek". */
export function loginUrl(next: string): string {
  // Routine links must stay in the fragment, even through sign-in.
  // LoginForm carries it back to the destination after the code is entered.
  const path = safeNext(next);
  const split = path.indexOf('#routine=');
  if (split >= 0) return `/login?next=${encodeURIComponent(path.slice(0, split))}${path.slice(split)}`;
  return `/login?next=${encodeURIComponent(path)}`;
}

/**
 * The long page's section anchors, and the app page that holds the same
 * thing now. An old link such as "ecorche.app/#volume" still scrolls to that
 * section on the long page; a signed-in lifter is sent from "/" to Train
 * (the browser keeps the "#volume"), and Train forwards them here.
 */
export const LEGACY_ANCHORS: Readonly<Record<string, string>> = {
  tracker: '/train',
  workout: '/train',
  protocol: '/learn/tempo',
  standards: '/program#standards',
  gauge: '/learn/intensity',
  volume: '/learn/volume',
  anatomy: '/learn/anatomy',
  sources: '/learn/sources',
};

const WORKOUT_DAY = /^workout(push|pull|legs)([ab])$/i;

/**
 * Where an old long-page anchor lives now: "#volume" → "/learn/volume",
 * "#workoutPushB" → "/train#pushB". Null when the hash is no old anchor
 * (including a day such as "#pushB", which Train shows itself).
 */
export function legacyAnchorTarget(hash: string): string | null {
  const name = hash.replace(/^#/, '');
  if (!name) return null;
  const day = WORKOUT_DAY.exec(name);
  if (day) return `/train#${day[1].toLowerCase()}${day[2].toUpperCase()}`;
  const key = name.toLowerCase();
  // Own keys only: "#constructor" must not find Object's.
  return Object.prototype.hasOwnProperty.call(LEGACY_ANCHORS, key) ? LEGACY_ANCHORS[key] : null;
}
