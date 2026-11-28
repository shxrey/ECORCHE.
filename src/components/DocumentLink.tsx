import type { AnchorHTMLAttributes } from 'react';

/**
 * A plain link that always does a full page load. Use it for links that
 * leave the app pages' frame: the long page, sign-in, the legal pages.
 * Between the app pages themselves (Train, Week, Program, Learn, You) use
 * next/link instead: a client-side move keeps the frame, and the rest timer,
 * tempo pacer and Workout Mode in it, running.
 */
export function DocumentLink(props: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} />;
}
