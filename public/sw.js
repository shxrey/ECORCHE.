/*
 * ÉCORCHÉ's service worker: a page that has been opened once opens again
 * without a signal (a gym basement), and training works as ever there,
 * because the log lives in the browser. Registered by
 * src/components/shell/ServiceWorker.tsx, in production builds only.
 *
 * - Next.js's build files (/_next/static/: scripts, styles, fonts). Their
 *   names change with every release, so a saved copy is never out of date:
 *   from the cache once saved.
 * - Pages: from the network first, so a release is never hidden behind an
 *   old copy. The saved copy is for when there's no connection, or no
 *   answer within 4 seconds (a weak signal); a short "you're offline" page
 *   if there's none.
 * - Everything else is left alone: Supabase (accounts and sync), signing
 *   in, the data a page fetches as you move around, other sites.
 *
 * Nothing personal is saved: the pages are the same for everyone (the log
 * is in the browser's own storage, not in the page). To retire this worker,
 * replace this file with one that unregisters itself.
 */
const VERSION = 1;
const PAGES = `ecorche-pages-v${VERSION}`;
const FILES = `ecorche-files-v${VERSION}`;
/** Old releases' build files are dropped, oldest first, past this many. */
const MAX_FILES = 150;
/** Never saved or served from the cache: signing in and out. */
const NEVER = ['/auth/', '/login', '/api/'];

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('ecorche-') && key !== PAGES && key !== FILES) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/_next/static/')) event.respondWith(buildFile(event, request));
  else if (request.mode === 'navigate' && !NEVER.some((path) => url.pathname.startsWith(path))) event.respondWith(page(event, request, url));
});

async function buildFile(event, request) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') event.waitUntil(cache.put(request, response.clone()).then(() => trim(cache)));
  return response;
}

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await cache.delete(key);
}

/** A weak signal (a gym basement) waits this long for the network before a saved copy is shown. */
const PATIENCE_MS = 4000;

async function page(event, request, url) {
  const cache = await caches.open(PAGES);
  // "/" for a signed-in lifter is Train, so offline that does too.
  const saved = async () => (await cache.match(url.pathname)) ?? (url.pathname === '/' ? await cache.match('/train') : undefined);
  const network = fetch(request).then((response) => {
    // A redirect (a signed-in lifter's "/" goes on to Train) isn't saved; the page it leads to is, when it loads.
    if (response.ok && response.type === 'basic' && !response.redirected) event.waitUntil(cache.put(url.pathname, response.clone()));
    return response;
  });
  event.waitUntil(network.catch(() => {})); // even when a saved copy answers first, the fresh one replaces it for next time
  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)).then(async () => (await saved()) ?? network);
  try {
    return await Promise.race([network, slow]);
  } catch {
    return (await saved()) ?? offlinePage(); // no connection at all
  }
}

function offlinePage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline — ÉCORCHÉ</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0B08;color:#F4F5F0;font:16px/1.6 system-ui,sans-serif;padding:24px;box-sizing:border-box}main{max-width:420px}h1{font-size:28px;margin:0 0 8px}p{color:#969C8C;margin:0 0 20px}a{color:#6FC9A4;font-weight:700}</style></head>
<body><main><h1>You're offline</h1><p>ÉCORCHÉ opens the pages you've already visited without a signal, but not this one yet. Your log is safe in this browser.</p><a href="/train">Go to Train</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
