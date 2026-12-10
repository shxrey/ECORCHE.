import { expect, test, type Page, type Request } from '@playwright/test';
import { appReady, goTo, openPage, saved, tickWithoutNumbers } from './helpers';

/**
 * Installing ÉCORCHÉ to the home screen and using it without a signal
 * (redesign step 3): the manifest (src/app/manifest.ts), its icons
 * (src/app/app-icon/) and the service worker (public/sw.js). The other test
 * files block the worker; these let it run.
 */
test.use({ serviceWorkers: 'allow' });

/** The worker's saved copies (public/sw.js): pages, build files, and the data for moves inside the app. */
const CACHES = ['ecorche-files-v2', 'ecorche-moves-v2', 'ecorche-pages-v2'];

/** The app's five pages, as the menu has them, and their titles. */
const APP_PAGES = [
  ['/train', 'Train — ÉCORCHÉ'],
  ['/week', 'Week — ÉCORCHÉ'],
  ['/program', 'Program — ÉCORCHÉ'],
  ['/learn', 'Learn — ÉCORCHÉ'],
  ['/you', 'You — ÉCORCHÉ'],
] as const;

/** Every address the worker has saved, by cache. */
function savedCopies(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const all: Record<string, string[]> = {};
    for (const name of await caches.keys()) all[name] = (await (await caches.open(name)).keys()).map((request) => request.url);
    return all;
  });
}

/** The pages the worker has saved, by path. */
async function savedPages(page: Page): Promise<string[]> {
  return ((await savedCopies(page))['ecorche-pages-v2'] ?? []).map((url) => new URL(url).pathname).sort();
}

/**
 * Follows the data Next.js fetches for the menu's links ("/week?_rsc=…",
 * a page's tree, then its page), from now on, so a test can wait until a
 * page's data is all in.
 */
function watchMoveData(page: Page) {
  const finished = new Map<string, number>();
  const going = new Set<Request>();
  const path = (request: Request) => new URL(request.url()).pathname;
  page.on('request', (request) => {
    if (new URL(request.url()).searchParams.has('_rsc')) going.add(request);
  });
  const end = (request: Request) => {
    if (going.delete(request)) finished.set(path(request), (finished.get(path(request)) ?? 0) + 1);
  };
  page.on('requestfinished', end);
  page.on('requestfailed', end);
  return {
    /** Until each page has had its tree and its page fetched, with nothing more still coming for it. */
    fetched: (paths: string[]) =>
      expect
        .poll(() => paths.every((p) => (finished.get(p) ?? 0) >= 2 && ![...going].some((request) => path(request) === p)))
        .toBe(true),
  };
}

test.describe('installs to the home screen and works offline', () => {
  test('the manifest names the app, opens it at "/", and its icons are there', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await (await request.get(href!)).json();
    expect(manifest).toMatchObject({ short_name: 'ÉCORCHÉ', start_url: '/', display: 'standalone', background_color: '#0A0B08' });
    expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toEqual(['any', 'any', 'maskable']);
    for (const icon of manifest.icons) {
      const response = await request.get(icon.src);
      expect(response.status(), icon.src).toBe(200);
      expect(response.headers()['content-type']).toBe('image/png');
    }
  });

  test('a page opened once opens again without a signal, and sets can still be ticked', async ({ page, context }) => {
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    // The worker saves a page and its files as they load: one more visit with it running.
    await page.reload();
    await appReady(page);
    await expect.poll(async () => Object.keys(await savedCopies(page)).sort()).toEqual(CACHES);

    await context.setOffline(true);
    await page.reload();
    await appReady(page);
    await expect(page.locator('#legsA .section-title')).toBeVisible();
    await tickWithoutNumbers(page, 'legs-a1', 1);
    expect((await saved(page)).doneMap).toEqual({ 'legs-a1-set1': true });
    await context.setOffline(false);
  });

  test('a page not opened yet says so when offline, and leads to Train', async ({ page, context }) => {
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    const response = await page.goto('/learn/sources');
    expect(response?.status()).toBe(503);
    await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to Train' })).toHaveAttribute('href', '/train');
    await context.setOffline(false);
  });

  test('pages reached only through the menu open and reload offline too', async ({ page, context }) => {
    // With a signal, the lifter opens Train and moves to Week and Program with the menu: client-side
    // moves, so neither page is ever loaded in full. The worker saves all five of the app's pages ahead.
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await goTo(page, 'Week');
    await appReady(page);
    await goTo(page, 'Program');
    await appReady(page);
    await expect.poll(() => savedPages(page)).toEqual(APP_PAGES.map(([path]) => path).sort());

    // In the basement, the menu still moves between them…
    await context.setOffline(true);
    await goTo(page, 'Week');
    await appReady(page);
    await expect(page).toHaveTitle('Week — ÉCORCHÉ');
    await goTo(page, 'Train');
    await appReady(page);
    await expect(page.locator('#legsA .section-title')).toBeVisible();

    // …and each one opens, and reloads, as itself: never the "you're offline" page.
    for (const [path, title] of APP_PAGES) {
      for (const load of [() => page.goto(path), () => page.reload()]) {
        const response = await load();
        expect(response?.status(), path).toBe(200);
        await appReady(page);
        await expect(page).toHaveTitle(title);
      }
    }
    await page.goto('/train#legsA');
    await appReady(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    expect((await saved(page)).doneMap).toEqual({ 'legs-a1-set1': true });
    await context.setOffline(false);
  });

  test('offline, a move with the menu stays inside the app, so the frame and its timers stay up', async ({ page, context }) => {
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Once more with the worker in charge: it saves the data Next.js fetches for the menu's pages.
    await page.reload();
    await appReady(page);
    await expect.poll(async () => ((await savedCopies(page))['ecorche-moves-v2'] ?? []).length).toBeGreaterThan(0);

    await context.setOffline(true);
    const data = watchMoveData(page);
    await page.reload(); // nothing in memory now: everything comes from the worker
    await appReady(page);
    // A click before Next.js has a page's data would fetch it afresh (never saved) and load the page in full.
    await data.fetched(['/week', '/program']);
    await page.evaluate(() => Object.assign(window, { __sameDocument: true }));
    for (const [label, title] of [['Week', 'Week — ÉCORCHÉ'], ['Program', 'Program — ÉCORCHÉ'], ['Train', 'Train — ÉCORCHÉ']] as const) {
      await goTo(page, label);
      await appReady(page);
      await expect(page).toHaveTitle(title);
      expect(await page.evaluate(() => '__sameDocument' in window), label).toBe(true);
    }
    await context.setOffline(false);
  });

  test('a returning lifter whose phone lost the saved pages gets them back when an app page loads', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => savedPages(page)).toHaveLength(APP_PAGES.length);
    await page.evaluate(async () => {
      const pages = await caches.open('ecorche-pages-v2');
      for (const request of await pages.keys()) await pages.delete(request);
    });
    await page.reload();
    await appReady(page);
    await expect.poll(() => savedPages(page)).toEqual(APP_PAGES.map(([path]) => path).sort());
  });

  test('a new version drops what the old one saved', async ({ page }) => {
    // Stand-ins for version 1's copies on a phone, there before the new worker arrives.
    await page.addInitScript(async () => {
      for (const name of ['ecorche-pages-v1', 'ecorche-files-v1']) await (await caches.open(name)).put('/train', new Response('old'));
    });
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(async () => Object.keys(await savedCopies(page)).filter((name) => name.endsWith('-v1'))).toEqual([]);
    expect(await savedPages(page)).toContain('/train');
  });

  test('signing in, sign-in links and other sites are never saved', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await appReady(page);
    await page.goto('/login');
    await page.goto('/auth/confirm');
    await openPage(page, '/you');
    const origin = new URL(page.url()).origin;
    for (const [name, urls] of Object.entries(await savedCopies(page))) {
      for (const url of urls) {
        const { origin: from, pathname } = new URL(url);
        expect(from, `${name}: ${url}`).toBe(origin);
        expect(['/auth/', '/login', '/api/'].some((path) => pathname.startsWith(path)), `${name}: ${url}`).toBe(false);
      }
    }
  });
});
