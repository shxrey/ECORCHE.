'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker (public/sw.js), which lets pages already
 * opened open again without a signal. Production builds only, after the page
 * has loaded, so it never competes with the page itself; in development it
 * would only get in the way of seeing changes.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const register = () => void navigator.serviceWorker.register('/sw.js').catch(() => {});
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}
