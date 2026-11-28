'use client';

import { useEffect } from 'react';
import { reveal } from './reveal';

/**
 * Starts the scroll fade-in for the page it's on. Rendered at the end of an
 * app page, inside it, so it runs once that page is live: started from the
 * frame around the pages, it could mark sections before React had taken
 * them over, and React would then complain the page didn't match.
 */
export function RevealOnMount() {
  useEffect(() => {
    reveal.watchAll();
  }, []);
  return null;
}
