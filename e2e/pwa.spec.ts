import { expect, test } from '@playwright/test';
import { appReady, openPage, saved, tickWithoutNumbers } from './helpers';

/**
 * Installing ÉCORCHÉ to the home screen and using it without a signal
 * (redesign step 3): the manifest (src/app/manifest.ts), its icons
 * (src/app/app-icon/) and the service worker (public/sw.js). The other test
 * files block the worker; these let it run.
 */
test.use({ serviceWorkers: 'allow' });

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
    await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(2);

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
});
