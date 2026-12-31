import { expect, test, type Page } from '@playwright/test';
import { openHome, openPage } from './helpers';

/**
 * The landing hero's rendered lifter (src/components/shell/HeroLoops.tsx):
 * six loops, the long page only. Whether the test browser can decode them
 * varies (Playwright's Chromium has no H.264), so these look at what is
 * shown and asked for, not at the frames.
 */

const LIFTS = [
  ['Squat', 'back-squat'],
  ['RDL', 'romanian-deadlift'],
  ['Bench', 'bench-press'],
  ['OHP', 'overhead-press'],
  ['Row', 'barbell-row'],
  ['Pull-Up', 'pull-up'],
] as const;

const card = (page: Page) => page.locator('.hero-loop-card');
const lift = (page: Page, name: string) => page.getByRole('group', { name: 'Lift shown' }).getByRole('button', { name, exact: true });

/** Every address asked for with "hero-loops/" in it, as file names. */
function loopRequests(page: Page) {
  const files: string[] = [];
  page.on('request', (request) => {
    const file = /\/hero-loops\/(.+)$/.exec(request.url())?.[1];
    if (file) files.push(file);
  });
  return files;
}
const videos = (files: string[]) => files.filter((file) => /\.(webm|mp4)$/.test(file));

test.describe('the hero loops', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'no-preference' }));

  test('the lift follows the tab, and a picked one stays until the tab changes', async ({ page }) => {
    const shows = async (name: string) => {
      await expect(lift(page, name)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.hero-loop-lifts [aria-pressed="true"]')).toHaveCount(1);
    };
    const tab = (group: string) => page.locator(`#groupTabs [data-tab-group="${group}"]`).click();
    await openHome(page);
    await shows('Squat');
    await tab('push');
    await shows('Bench');
    await tab('pull');
    await shows('Row');
    await lift(page, 'Pull-Up').click();
    await shows('Pull-Up');
    await page.locator('#btnDayB').click(); // same tab, other day
    await shows('Pull-Up');
    await tab('legs');
    await shows('Squat');
    await tab('pull');
    await shows('Row');
  });

  test("another day's address opens with that tab's lift", async ({ page }) => {
    await openHome(page, '#pushB');
    await expect(lift(page, 'Bench')).toHaveAttribute('aria-pressed', 'true');
  });

  test('each button shows its lift', async ({ page }) => {
    await openHome(page);
    for (const [name, file] of LIFTS) {
      await lift(page, name).click();
      await expect(lift(page, name)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.hero-loop-lifts [aria-pressed="true"]')).toHaveCount(1);
      await expect(card(page).locator('source').first()).toHaveAttribute('srcset', `/hero-loops/${file}-poster.webp`);
      await expect(card(page).locator('video source').first()).toHaveAttribute('src', `/hero-loops/${file}.webm`);
    }
  });

  test('every file it can ask for is there, with the right type', async ({ request }) => {
    for (const [, file] of LIFTS)
      for (const [end, type] of [['.webm', 'video/webm'], ['.mp4', 'video/mp4'], ['-poster.webp', 'image/webp'], ['-poster.jpg', 'image/jpeg']]) {
        const response = await request.head(`/hero-loops/${file}${end}`); // not the 13 MB themselves
        expect(response.status(), file + end).toBe(200);
        expect(response.headers()['content-type'], file + end).toBe(type);
      }
  });

  test('only the lift on show is downloaded', async ({ page }) => {
    const files = loopRequests(page);
    await openHome(page);
    await expect.poll(() => videos(files).length).toBeGreaterThan(0);
    expect(files.filter((file) => !file.startsWith('back-squat'))).toEqual([]);
  });

  test('with reduced motion, the still stays and no video loads until Play is pressed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const files = loopRequests(page);
    await openHome(page);
    await expect(card(page).locator('img')).toBeVisible();
    await lift(page, 'RDL').click();
    await expect(card(page).locator('img')).toHaveAttribute('src', '/hero-loops/romanian-deadlift-poster.jpg');
    await page.waitForTimeout(500);
    await expect(card(page).locator('video')).toHaveCount(0);
    expect(videos(files)).toEqual([]);
    await card(page).getByRole('button', { name: 'Play the lift' }).click();
    await expect.poll(() => videos(files).length).toBeGreaterThan(0);
  });

  test('Pause stops it', async ({ page }) => {
    await openHome(page);
    await card(page).getByRole('button', { name: 'Pause the lift' }).click();
    await expect(card(page).getByRole('button', { name: 'Play the lift' })).toBeVisible();
    expect(await card(page).locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });

  test('in light mode it sits on a dark card', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openHome(page);
    await expect.poll(() => card(page).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 11, 8)');
  });

  test('the app pages never show or ask for them', async ({ page }) => {
    const files = loopRequests(page);
    for (const path of ['/train#legsA', '/week', '/program', '/learn', '/you']) {
      await openPage(page, path);
      await expect(page.locator('.hero-loops')).toHaveCount(0);
    }
    expect(files).toEqual([]);
  });

  // Phones as a browser leaves them (its bars take about 180px), a tablet both ways up.
  for (const [width, height] of [[375, 553], [390, 664], [430, 740], [768, 1024], [1024, 768]])
    test(`the headline is above the fold at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openHome(page);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      const title = (await page.locator('#heroTitle').boundingBox())!;
      expect(title.y + title.height).toBeLessThanOrEqual(height);
    });

  for (const width of [320, 390, 768, 1024, 1100, 1440])
    test(`nothing spills sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openHome(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const box = (await page.locator('.hero-loops').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    });
});
