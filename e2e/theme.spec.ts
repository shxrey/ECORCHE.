import { expect, test, type Page } from '@playwright/test';
import { openHome, openPage } from './helpers';

/**
 * Light mode (C7 in the redesign review): it follows the phone's setting,
 * unless the lifter picks Light or Dark on You (kept on this device).
 * src/lib/theme.ts, src/styles/light.css. The other test files run dark.
 */

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const barColour = (page: Page) => page.locator('meta[name="theme-color"]').first().getAttribute('content');
const LIGHT = 'rgb(236, 235, 229)';
const DARK = 'rgb(10, 11, 8)';

test.describe('on a phone set to light', () => {
  test.use({ colorScheme: 'light' });

  test('every kind of page is light, from before it is drawn, and the browser bar matches', async ({ page }) => {
    // What the theme was when the page's HTML had just arrived, before any of its scripts ran.
    await page.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => ((window as unknown as { __early: string }).__early = document.documentElement.dataset.theme ?? '')),
    );
    for (const open of [(p: Page) => openHome(p), (p: Page) => openPage(p, '/train#legsA'), (p: Page) => openPage(p, '/learn')]) {
      await open(page);
      expect(await page.evaluate(() => (window as unknown as { __early: string }).__early)).toBe('light');
      expect(await theme(page)).toBe('light');
      await expect.poll(() => background(page)).toBe(LIGHT);
      expect(await barColour(page)).toBe('#ECEBE5');
    }
  });

  test('You can pick Dark instead: kept after a reload, and "Phone" follows the phone again', async ({ page }) => {
    await openPage(page, '/you');
    const toggle = page.getByRole('group', { name: 'Colour theme' });
    await expect(toggle.getByRole('button', { name: 'Phone' })).toHaveAttribute('aria-pressed', 'true');
    await toggle.getByRole('button', { name: 'Dark' }).click();
    await expect.poll(() => theme(page)).toBe('dark');
    // (Waited for: with "reduce motion" on, every colour change takes a tiny transition.)
    await expect.poll(() => background(page)).toBe(DARK);
    expect(await barColour(page)).toBe('#0A0B08');

    await openHome(page);
    expect(await theme(page)).toBe('dark');
    await openPage(page, '/you');
    await expect(toggle.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
    await toggle.getByRole('button', { name: 'Phone' }).click();
    await expect.poll(() => theme(page)).toBe('light');
  });
});

test.describe('on a phone set to dark', () => {
  test.use({ colorScheme: 'dark' });

  test('everything stays dark, the original look, unless Light is picked', async ({ page }) => {
    await openHome(page);
    expect(await theme(page)).toBe('dark');
    await expect.poll(() => background(page)).toBe(DARK);
    await openPage(page, '/you');
    await page.getByRole('group', { name: 'Colour theme' }).getByRole('button', { name: 'Light' }).click();
    await expect.poll(() => theme(page)).toBe('light');
    await expect.poll(() => background(page)).toBe(LIGHT);
  });

  test('when the phone switches, a page following it switches too', async ({ page }) => {
    await openPage(page, '/train#legsA');
    expect(await theme(page)).toBe('dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => theme(page)).toBe('light');
  });
});
