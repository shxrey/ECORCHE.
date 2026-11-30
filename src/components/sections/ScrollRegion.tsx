'use client';

import type { ReactNode } from 'react';
import { useHydrated } from '@/lib/useHydrated';

/**
 * A wrapper that scrolls sideways on a phone (Anatomy's comparison tables).
 * Once the page is live it's a named region a keyboard can reach and scroll
 * with the arrow keys; the server HTML stays the original page's div.
 */
export function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  const hydrated = useHydrated();
  return (
    <div className="reveal" style={{ overflowX: 'auto' }} {...(hydrated ? { tabIndex: 0, role: 'region', 'aria-label': label } : {})}>
      {children}
    </div>
  );
}
