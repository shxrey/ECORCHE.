import { expect, test } from '@playwright/test';
import { deflateSync } from 'node:zlib';
import { openPage, saved, seed } from './helpers';
import { protocolPlan } from '../src/lib/routine/overrides';

const own = 'u-7k2m9x4q';
const name = '<img src=x onerror=alert(1)> Press';
const cues = '<svg onload=alert(1)> Pause & press';
const custom = { v: 1, items: { [own]: { v: 1, name, cues, muscles: ['chest', 'triceps'], equipment: 'machine' } } };
const pushA = protocolPlan('pushA');
pushA.slots.unshift({ slot: 'push-a9', exercise: own, sets: 4, reps: '8-10', rir: '1-2' });
pushA.slots[1].sets = 2;
const routine = { v: 1, days: { pushA } };

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe('You dot ' + colorScheme, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme });
    test('offline state overrides the normal tab glow and keeps AA contrast', async ({ page }) => {
      await openPage(page, '/program');
      // Accounts are off in this build. Give the real You tab its signed-in marker.
      const tab = page.locator('.app-nav-link[href="/you"]');
      const colors = await tab.evaluate(link => {
        const dot = document.createElement('span');
        dot.className = 'dot';
        link.append(dot);
        const normal = getComputedStyle(dot).backgroundColor;
        link.setAttribute('data-sync', 'offline');
        const offline = getComputedStyle(dot).backgroundColor;
        const shadow = getComputedStyle(dot).boxShadow;
        dot.style.color = 'var(--ink-muted)';
        const muted = getComputedStyle(dot).color;
        dot.style.color = 'var(--bg)';
        const background = getComputedStyle(dot).color;
        link.setAttribute('data-sync', 'idle');
        return { normal, offline, shadow, muted, background, restored: getComputedStyle(dot).backgroundColor };
      });
      expect(colors.offline).toBe(colors.muted);
      expect(colors.shadow).toBe('none');
      expect(colors.offline).not.toBe(colors.normal);
      expect(colors.restored).toBe(colors.normal);
      const luminance = (rgb: string) => rgb.match(/\d+/g)!.reduce((sum, value, i) => {
        const c = Number(value) / 255;
        return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
      const pair = [colors.offline, colors.background].map(luminance);
      expect((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05)).toBeGreaterThanOrEqual(3);
    });
  });

  for (const width of [390, 1280]) {
    test.describe('Share ' + colorScheme + ' ' + width, () => {
      test.use({ viewport: { width, height: 844 }, colorScheme });
      test('copy, preview, inspect volume, adopt and undo without interpreting custom text as HTML', async ({ page, browser }) => {
        await seed(page, { extra: { hb_routine_v1: JSON.stringify(routine), hb_custom_exercises_v1: JSON.stringify(custom) } });
        // Keep the real system clipboard untouched.
        await page.addInitScript(useItem => {
          const writeText = async (link: string) => sessionStorage.setItem('copied', link);
          const write = async ([item]: ClipboardItem[]) => writeText(await (await item.getType('text/plain')).text());
          Object.defineProperty(navigator, 'clipboard', { value: useItem ? { write } : { writeText } });
        }, width === 390);
        await openPage(page, '/program');
        await page.getByRole('button', { name: 'Share routine' }).click();
        await expect(page.getByText('Routine link copied.')).toBeVisible();
        const link = await page.evaluate(() => sessionStorage.getItem('copied')!);
        expect(link).toMatch(/\/program#routine=[\w-]+$/);

        const recipient = await browser.newPage({ colorScheme, viewport: { width, height: 844 }, serviceWorkers: 'block' });
        try {
          const requests: string[] = [];
          recipient.on('request', request => requests.push(request.url()));
          const ticks = { 'push-a1-set1': true, 'push-a1-set3': true, 'legs-a1-set1': true };
          await seed(recipient, { doneMap: ticks });
          await openPage(recipient, link);
          const dialog = recipient.getByRole('dialog', { name: 'Shared routine' });
          await expect(dialog).toBeVisible();
          await expect(dialog.locator('details')).toHaveCount(6);
          await expect(dialog.getByText(name, { exact: true })).toBeVisible();
          await expect(dialog.getByText(cues, { exact: true })).toBeVisible();
          await expect(dialog.locator('img, [onload], [onerror]')).toHaveCount(0);
          await expect(dialog.locator('li').filter({ hasText: name })).toContainText('4 × 8-10 · 1-2 RIR');
          if (width < 760) await dialog.getByRole('button', { name: 'Volume Doctor' }).click();
          await expect(dialog.locator('button.doctor-line')).toHaveCount(14);
          const chest = dialog.locator('[data-muscle="Chest"]');
          await expect(chest.locator('strong')).toHaveText('21');
          await chest.click();
          await expect(dialog.locator('.doctor-note')).toContainText('High volume');
          expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.clientWidth <= innerWidth)).toBe(true);
          expect(await recipient.evaluate(() => localStorage.getItem('hb_routine_v1') || localStorage.getItem('hb_custom_exercises_v1'))).toBeNull();
          expect(requests.some(url => url.includes(new URL(link).hash.slice(9)))).toBe(false);

          await dialog.getByRole('button', { name: 'Use this routine' }).click();
          await expect(recipient).toHaveURL(/\/program$/);
          await recipient.locator('.program-day-tabs button').nth(1).click();
          const card = recipient.locator('[data-exercise="' + own + '"]');
          await expect(card.locator('h3')).toHaveText(name);
          // Custom lifts have tags but no activation rows. Both muscles must light on the card.
          const map = card.locator('.card-map');
          await expect(map.locator('.fd-t-chest').first()).toBeVisible();
          await expect(map.locator('.fd-t-tri').first()).toBeVisible();
          await card.locator('.exercise-header').click();
          await expect(card.getByText(cues, { exact: true })).toBeVisible();
          await expect(card.locator('img[src=x], [onload], [onerror]')).toHaveCount(0);
          expect((await saved(recipient)).doneMap).toEqual({ 'push-a1-set1': true, 'legs-a1-set1': true });
          await recipient.getByRole('button', { name: 'Undo', exact: true }).click();
          await expect(card).toHaveCount(0);
          expect((await saved(recipient)).doneMap).toEqual(ticks);
          expect(await recipient.evaluate(() => JSON.parse(localStorage.getItem('hb_custom_exercises_v1')!).items)).toEqual({});
        } finally {
          await recipient.close();
        }
      });
    });
  }
}

test('invalid links and future exercises cannot replace a saved week on navigation or hash change', async ({ page }) => {
  const before = JSON.stringify(routine);
  await seed(page, { extra: { hb_routine_v1: before, hb_custom_exercises_v1: JSON.stringify(custom) } });
  await openPage(page, '/program#routine=bad!');
  const dialog = page.locator('dialog.share-dialog');
  await expect(dialog.getByRole('alert')).toContainText('invalid');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const future = { v: 1, days: { pushA: { v: 1, slots: [{ ...pushA.slots[0], exercise: 'new-lift' }] } }, items: {} };
  await page.evaluate(hash => { location.hash = hash; }, '#routine=' + deflateSync(JSON.stringify(future)).toString('base64url'));
  await expect(dialog.getByRole('alert')).toContainText('newer exercise');
  await expect(dialog.getByText('Use this routine')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('hb_routine_v1'))).toBe(before);
});
