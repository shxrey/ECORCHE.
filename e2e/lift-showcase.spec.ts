import { expect, test, type Page } from '@playwright/test';
import { openHome, openPage } from './helpers';

/**
 * "The Six Lifts", the landing page's rendered lifter
 * (src/components/sections/LiftShowcase.tsx). Whether the test browser can
 * decode the loops varies (Playwright's Chromium has no H.264), so these
 * look at what is shown and asked for, not at the frames.
 */

const LIFTS = [
  ['Squat', 'back-squat'],
  ['RDL', 'romanian-deadlift'],
  ['Bench', 'bench-press'],
  ['OHP', 'overhead-press'],
  ['Row', 'barbell-row'],
  ['Pull-Up', 'pull-up'],
] as const;

const section = (page: Page) => page.locator('#lifts');
const stage = (page: Page) => page.locator('.lifts-stage');
const lift = (page: Page, name: string) => page.getByRole('group', { name: 'Lift shown' }).getByRole('button', { name, exact: true });
const tab = (page: Page, group: string) => page.locator(`#groupTabs [data-tab-group="${group}"]`);
const scrollToTop = (page: Page) => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
const scrollToStage = (page: Page) => stage(page).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));

/** Every loop file asked for, by name. */
function loopRequests(page: Page) {
  const files: string[] = [];
  page.on('request', (request) => {
    const file = /\/lift-loops\/(.+)$/.exec(request.url())?.[1];
    if (file) files.push(file);
  });
  return files;
}
const videos = (files: string[]) => files.filter((file) => /\.(webm|mp4)$/.test(file));

test.describe('The Six Lifts', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'no-preference' }));

  test('comes right after the hero, which has no picture or video of its own', async ({ page }) => {
    await openHome(page);
    expect(await page.locator('.hero').evaluate((hero) => hero.nextElementSibling?.id)).toBe('lifts');
    await expect(page.locator('.hero')).toHaveClass('hero');
    await expect(page.locator('.hero').locator('img, video, picture')).toHaveCount(0);
  });

  test('the lift follows the hero tab, and a picked one stays until the tab changes', async ({ page }) => {
    const shows = async (name: string) => {
      await expect(lift(page, name)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.lifts-switch [aria-pressed="true"]')).toHaveCount(1);
    };
    await openHome(page);
    await shows('Squat');
    await tab(page, 'push').click();
    await shows('Bench');
    await tab(page, 'pull').click();
    await shows('Row');
    await lift(page, 'Pull-Up').click();
    await shows('Pull-Up');
    await page.locator('#btnDayB').click(); // same tab, other day
    await shows('Pull-Up');
    await tab(page, 'legs').click();
    await shows('Squat');
    await tab(page, 'pull').click();
    await shows('Row');
  });

  test('each button shows its lift', async ({ page }) => {
    await openHome(page);
    await scrollToStage(page);
    for (const [name, file] of LIFTS) {
      await lift(page, name).click();
      await expect(lift(page, name)).toHaveAttribute('aria-pressed', 'true');
      await expect(stage(page).locator('source').first()).toHaveAttribute('srcset', `/lift-loops/${file}-poster.webp`);
      await expect(stage(page).locator('video source').first()).toHaveAttribute('src', `/lift-loops/${file}.webm`);
    }
  });

  test('every file it can ask for is there, with the right type', async ({ request }) => {
    for (const [, file] of LIFTS)
      for (const [end, type] of [['.webm', 'video/webm'], ['.mp4', 'video/mp4'], ['-poster.webp', 'image/webp'], ['-poster.jpg', 'image/jpeg']]) {
        const response = await request.head(`/lift-loops/${file}${end}`); // not the 13 MB themselves
        expect(response.status(), file + end).toBe(200);
        expect(response.headers()['content-type'], file + end).toBe(type);
      }
  });

  for (const [width, height] of [[390, 664], [390, 844], [768, 1024], [1366, 768], [1440, 900], [1920, 1080]])
    test(`no video is fetched until it's scrolled near, at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const files = loopRequests(page);
      await openHome(page);
      await scrollToTop(page);
      await page.waitForTimeout(700);
      await expect(stage(page).locator('video')).toHaveCount(0);
      expect(videos(files)).toEqual([]);
      await scrollToStage(page);
      await expect.poll(() => videos(files).length).toBeGreaterThan(0);
      expect(files.filter((file) => !file.startsWith('back-squat'))).toEqual([]); // and only the lift on show
    });

  test('with reduced motion, the still stays and no video loads until Play is pressed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const files = loopRequests(page);
    await openHome(page);
    await scrollToStage(page);
    await expect(stage(page).locator('img')).toBeVisible();
    await lift(page, 'RDL').click();
    await expect(stage(page).locator('img')).toHaveAttribute('src', '/lift-loops/romanian-deadlift-poster.jpg');
    await page.waitForTimeout(500);
    await expect(stage(page).locator('video')).toHaveCount(0);
    expect(videos(files)).toEqual([]);
    await stage(page).getByRole('button', { name: 'Play the lift' }).click();
    await expect.poll(() => videos(files).length).toBeGreaterThan(0);
  });

  test('Pause stops it', async ({ page }) => {
    await openHome(page);
    await scrollToStage(page);
    await expect(stage(page).locator('video')).toHaveCount(1);
    await stage(page).getByRole('button', { name: 'Pause the lift' }).click();
    await expect(stage(page).getByRole('button', { name: 'Play the lift' })).toBeVisible();
    expect(await stage(page).locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });

  test('in light mode it sits on a dark card', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openHome(page);
    await expect.poll(() => stage(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 11, 8)');
  });

  test('Workout Mode clears it away with the rest of the page', async ({ page }) => {
    await openHome(page, '#legsA');
    await page.locator('#legsA .progress-kiosk-btn').click();
    await expect(section(page)).toBeHidden();
    await page.locator('#kioskMinibarBtn').click();
    await expect(section(page)).toBeVisible();
  });

  test('the app pages never show or ask for it', async ({ page }) => {
    const files = loopRequests(page);
    for (const path of ['/train#legsA', '/week', '/program', '/learn', '/you']) {
      await openPage(page, path);
      await expect(section(page)).toHaveCount(0);
    }
    expect(files).toEqual([]);
  });

  for (const width of [320, 390, 768, 769, 1024, 1440])
    test(`nothing spills sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openHome(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const part of ['.lifts-stage', '.lifts-switch button:last-child']) {
        const box = (await page.locator(part).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
    });
});
