/*
 * ÉCORCHÉ's service worker: the app opens again without a signal (a gym
 * basement), and training works as ever there, because the log lives in the
 * browser. Registered by src/components/shell/ServiceWorker.tsx, in
 * production builds only.
 *
 * - Next.js's build files (/_next/static/: scripts, styles, fonts). Their
 *   names change with every release, so a saved copy is never out of date:
 *   from the cache once saved.
 * - Pages, loaded in full (an address typed, a reload, the home-screen
 *   icon): from the network first, so a release is never hidden behind an
 *   old copy. The saved copy is for when there's no connection, or no
 *   answer within 4 seconds (a weak signal); a short "you're offline" page
 *   if there's none.
 * - The app's five pages (Train, Week, Program, Learn, You) are saved ahead,
 *   with the build files each one names, whenever one of them loads: a
 *   lifter who opened Train and moved to Week with the menu never loaded
 *   Week's page itself, and must still be able to reload it offline.
 * - Moves inside the app (next/link): Next.js fetches the next page's data
 *   ("/week?_rsc=…", with an RSC header), not its page. Network first too,
 *   saved under that whole address: Next.js makes the "_rsc" value from the
 *   request headers that change the answer, so different answers never share
 *   one. Offline, a saved copy keeps the move inside the app (the rest timer
 *   and Workout Mode carry on); with none, Next.js loads the page in full
 *   instead, and the saved page answers.
 * - Everything else is left alone: Supabase (accounts and sync), signing in
 *   and out (/auth/, /login, /api/: never saved, as a page or as data),
 *   other sites.
 *
 * Nothing personal is saved: the pages and their data are the same for
 * everyone (the log is in the browser's own storage, not in the page). Bump
 * VERSION to drop every saved copy (with the app open, a new version saves
 * it again before it takes over). To retire this worker, replace this file
 * with one that unregisters itself.
 */
const VERSION = 2;
const PAGES = `ecorche-pages-v${VERSION}`;
const FILES = `ecorche-files-v${VERSION}`;
/** The data Next.js fetches for a move inside the app. */
const MOVES = `ecorche-moves-v${VERSION}`;
/** Old releases' build files are dropped, oldest first, past this many (a whole release has under 100). */
const MAX_FILES = 200;
/** Moves' data, dropped oldest first past this many. */
const MAX_MOVES = 120;
/** Never saved or served from the cache: signing in and out. */
const NEVER = ['/auth/', '/login', '/api/'];
/** The app's pages, the menu's five (src/components/app/AppNav.tsx), saved ahead. */
const APP = ['/train', '/week', '/program', '/learn', '/you'];
/** A page saved ahead is fetched again once its copy is older than this: at most five small requests an hour. */
const FRESH_MS = 60 * 60 * 1000;
/** A weak signal (a gym basement) waits this long for the network before a saved copy is shown. */
const PATIENCE_MS = 4000;

const never = (url) => NEVER.some((path) => url.pathname.startsWith(path));
const inApp = (url) => APP.some((page) => url.pathname === page || url.pathname.startsWith(`${page}/`));

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // With the app open, a new version saves it before taking over (and before the old version's copies go).
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (open.some((client) => inApp(new URL(client.url)))) await saveApp();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const current = [PAGES, FILES, MOVES];
      for (const key of await caches.keys()) if (key.startsWith('ecorche-') && !current.includes(key)) await caches.delete(key);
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
  else if (never(url)) return;
  else if (request.mode === 'navigate') event.respondWith(page(event, request, url));
  else if (request.headers.get('RSC') === '1' && url.searchParams.has('_rsc')) event.respondWith(move(event, request));
});

async function buildFile(event, request) {
  const cache = await caches.open(FILES);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') event.waitUntil(cache.put(request, response.clone()).then(() => trim(cache, MAX_FILES)));
  return response;
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

/**
 * From the network first. The saved copy (`saved()`) answers when there's
 * no connection, or no answer within PATIENCE_MS; `none()` when there's no
 * saved copy either. `keep` is given every good answer from the network, to
 * save it.
 */
async function networkFirst(event, request, saved, keep, none) {
  const network = fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') keep(response);
    return response;
  });
  event.waitUntil(network.catch(() => {})); // even when a saved copy answers first, the fresh one replaces it for next time
  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)).then(async () => (await saved()) ?? network);
  try {
    return await Promise.race([network, slow]);
  } catch {
    return (await saved()) ?? none(); // no connection at all
  }
}

async function page(event, request, url) {
  const cache = await caches.open(PAGES);
  // "/" for a signed-in lifter is Train, so offline that does too.
  const saved = async () => (await cache.match(url.pathname)) ?? (url.pathname === '/' ? await cache.match('/train') : undefined);
  const keep = (response) => {
    // A redirect (a signed-in lifter's "/" goes on to Train) isn't saved; the page it leads to is, when it loads.
    if (response.redirected) return;
    // Then the rest of the app, which finds this page's fresh copy and leaves it.
    event.waitUntil(cache.put(url.pathname, response.clone()).then(() => (inApp(url) ? saveApp() : undefined)));
  };
  return networkFirst(event, request, saved, keep, offlinePage);
}

async function move(event, request) {
  const cache = await caches.open(MOVES);
  // The "_rsc" value in the address stands for the headers the answer varies by, so the address alone finds it.
  const saved = () => cache.match(request, { ignoreVary: true });
  const keep = (response) => {
    if (response.redirected || !response.headers.get('Content-Type')?.startsWith('text/x-component')) return;
    event.waitUntil(cache.put(request, response.clone()).then(() => trim(cache, MAX_MOVES)));
  };
  // No connection and nothing saved: the request fails, as it would without this worker, and Next.js loads the page in full.
  return networkFirst(event, request, saved, keep, () => Response.error());
}

let saving = null;

/** Saves the app's five pages ahead (see the top), one run at a time. Never fails: the next page load tries again. */
function saveApp() {
  saving ??= saveAppNow()
    .catch(() => {})
    .finally(() => (saving = null));
  return saving;
}

async function saveAppNow() {
  const pages = await caches.open(PAGES);
  const files = new Set();
  for (const path of APP) {
    const saved = await pages.match(path);
    // Within an hour either way: a phone whose clock is off (a day behind, say) refreshes rather than waits.
    if (saved && Math.abs(Date.now() - Date.parse(saved.headers.get('Date') ?? '')) < FRESH_MS) continue;
    // "manual": for a visitor who isn't signed in, Train, Week and You lead to the sign-in page, which isn't fetched or saved.
    const response = await fetch(path, { headers: { Accept: 'text/html' }, cache: 'no-cache', redirect: 'manual' }).catch(() => null);
    if (!response?.ok || response.type !== 'basic' || !response.headers.get('Content-Type')?.startsWith('text/html')) continue;
    await pages.put(path, response.clone());
    for (const file of filesNamed(await response.text(), self.location.href)) files.add(file);
  }
  if (files.size) await saveFiles(files);
}

/** The build files a page or stylesheet names ("/_next/static/…", or "../media/…" in a stylesheet), as full addresses. */
function filesNamed(text, base) {
  const found = new Set();
  const add = (address) => {
    const url = new URL(address, base);
    if (url.origin === self.location.origin && url.pathname.startsWith('/_next/static/')) found.add(url.href);
  };
  for (const [address] of text.matchAll(/\/_next\/static\/[^"'\s\\)<>]+/g)) add(address);
  for (const [, address] of text.matchAll(/url\(\s*["']?([^"')\s]+)/g)) if (!address.startsWith('#') && !address.startsWith('data:')) add(address);
  return found;
}

/** Saves the build files not saved yet, then the fonts their stylesheets name. */
async function saveFiles(addresses) {
  const cache = await caches.open(FILES);
  const fonts = new Set();
  await fourAtATime(addresses, async (address) => {
    const response = await saveFile(cache, address);
    if (response && new URL(address).pathname.endsWith('.css')) for (const font of filesNamed(await response.text(), address)) fonts.add(font);
  });
  await fourAtATime([...fonts].filter((font) => !addresses.has(font)), (font) => saveFile(cache, font));
  await trim(cache, MAX_FILES);
}

/** The saved copy of a build file, fetched and saved first if there's none. Null when it can't be had. */
async function saveFile(cache, address) {
  const saved = await cache.match(address);
  if (saved) return saved;
  const response = await fetch(address).catch(() => null);
  if (!response?.ok || response.type !== 'basic') return null;
  await cache.put(address, response.clone());
  return response;
}

/** Runs `task` on every item, four at a time, so a weak signal isn't flooded. */
async function fourAtATime(items, task) {
  const queue = [...items];
  const next = async () => {
    while (queue.length) await task(queue.shift());
  };
  await Promise.all([next(), next(), next(), next()]);
}

function offlinePage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline — ÉCORCHÉ</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0B08;color:#F4F5F0;font:16px/1.6 system-ui,sans-serif;padding:24px;box-sizing:border-box}main{max-width:420px}h1{font-size:28px;margin:0 0 8px}p{color:#969C8C;margin:0 0 20px}a{color:#6FC9A4;font-weight:700}</style></head>
<body><main><h1>You're offline</h1><p>ÉCORCHÉ opens the pages you've already visited without a signal, but not this one yet. Your log is safe in this browser.</p><a href="/train">Go to Train</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
