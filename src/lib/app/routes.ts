/**
 * Where each visitor may go (src/proxy.ts sends them; the app frame checks
 * again in the browser):
 * - "/" is the long page, the front door for everyone who isn't signed in;
 *   signed-in lifters go straight to Train.
 * - Train, Week and You need an account (logging a workout needs one:
 *   decided 28 Nov 2026). Program and Learn are public.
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
  return `/login?next=${encodeURIComponent(safeNext(next))}`;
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
