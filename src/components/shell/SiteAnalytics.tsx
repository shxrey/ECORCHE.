'use client';

import { Analytics } from '@vercel/analytics/next';
import { usePathname } from 'next/navigation';

/**
 * Anonymous, cookie-free visit counts (Vercel Web Analytics; described on
 * /privacy), on every page but the sign-in link's (/auth/...): its address
 * carries a one-time sign-in token until the button is pressed, and that
 * must never go anywhere else.
 */
export function SiteAnalytics() {
  const path = usePathname();
  if (path?.startsWith('/auth/')) return null;
  return <Analytics beforeSend={event => ({ ...event, url: event.url.split('#routine=')[0] })} />;
}
