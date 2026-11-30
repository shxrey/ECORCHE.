import { expect, test, type Page } from '@playwright/test';
import { dot, goTo, openApp, openHome, openPage, tickWithoutNumbers } from './helpers';

/**
 * The app pages (Train, Week, Program, Learn, You) and their shared frame:
 * the menu, timers that carry on between pages, old links, and the long
 * page as the front door. (Built without accounts, so Train, Week and You
 * open here; the sign-in gates are tested in src/proxy.test.ts.)
 */

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const restSeconds = async (page: Page) => {
  const [m, s] = (await page.locator('#rtTime').textContent())!.split(':').map(Number);
  return m * 60 + s;
};

test.describe('the frame around the app pages', () => {
  test('on a wide screen a sidebar links the five pages and marks the current one', async ({ page }) => {
    await openApp(page);
    await expect(menu(page).getByRole('link')).toContainText(['Train', 'Week', 'Program', 'Learn', 'You']);
    await expect(menu(page).getByRole('link', { name: 'Train', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.app-meter')).toContainText('0 / 132 sets');
    await goTo(page, 'Program');
    await expect(menu(page).getByRole('link', { name: 'Program', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(menu(page).getByRole('link', { name: 'Train', exact: true })).not.toHaveAttribute('aria-current', 'page');
    const box = await menu(page).boundingBox();
    expect(box!.x).toBe(0);
    expect(box!.height).toBeGreaterThan(600); // the whole height of the window
  });

  test('on a phone the pages are a tab bar at the bottom, and nothing slides sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/train', '/week', '/program', '/learn', '/learn/anatomy', '/you']) {
      await openPage(page, path);
      const box = await menu(page).boundingBox();
      // The window's own height: Safari's engine on Windows can scale the page, so it's not always the 844 asked for.
      const height = await page.evaluate(() => window.innerHeight);
      expect(Math.abs(box!.y + box!.height - height), path).toBeLessThanOrEqual(1);
      await expect(page.locator('.app-meter'), path).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    }
    await goTo(page, 'Learn');
    await expect(page.locator('.learn-grid')).toBeVisible();
  });

  test('the rest timer keeps counting while the lifter looks at other pages', async ({ page }) => {
    await openApp(page);
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await expect(page.locator('#restTimer')).toHaveClass(/visible/);
    const start = await restSeconds(page);

    await goTo(page, 'Program');
    await expect(page.locator('#restTimer')).toHaveClass(/visible/);
    await goTo(page, 'Learn');
    await page.waitForTimeout(2200);
    expect(await restSeconds(page)).toBeLessThanOrEqual(start - 2);
    await expect(page.locator('#restTimer')).toHaveClass(/visible/);

    await goTo(page, 'Train');
    await expect(page.locator('#restTimer')).toHaveClass(/visible/);
    await expect(dot(page, 'legs-a1', 1)).toHaveClass(/done/);
    await expect(page.locator('#mbSessionTimer')).not.toHaveText('00:00');
  });

  test('Workout Mode carries on across pages; only Train folds the menu away', async ({ page }) => {
    await openPage(page, '/program');
    await goTo(page, 'Train');
    await page.locator('#legsA .progress-kiosk-btn').click();
    await expect(page.locator('body')).toHaveClass(/kiosk-mode/);
    await expect(menu(page)).toBeHidden();

    await page.goBack(); // to Program, without leaving the app
    await expect(page).toHaveURL(/\/program$/);
    await expect(page.locator('body')).toHaveClass(/kiosk-mode/);
    await expect(menu(page)).toBeVisible();

    await goTo(page, 'Train');
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('#kioskMinibarBtn')).toHaveText('Finish Workout');
    await page.locator('#kioskMinibarBtn').click();
    await expect(page.locator('body')).not.toHaveClass(/kiosk-mode/);
    await expect(menu(page)).toBeVisible();
  });

  test('every app page loads without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      // Vercel's visitor-stats script only exists on Vercel, not on this test server.
      if (m.type() === 'error' && !m.text().includes('/_vercel/') && !m.location().url.includes('/_vercel/')) errors.push(`${m.text()} (${page.url()})`);
    });
    page.on('pageerror', (e) => errors.push(e.message));
    for (const path of ['/train', '/week', '/program', '/learn', '/learn/tempo', '/learn/intensity', '/learn/volume', '/learn/anatomy', '/learn/sources', '/you']) {
      await openPage(page, path);
      await page.mouse.wheel(0, 4000);
      await page.waitForTimeout(250);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('the front door and old links', () => {
  test('the long page and the app pages keep one log: a set ticked on one is ticked on the other', async ({ page }) => {
    await openHome(page, '#legsA');
    await dot(page, 'legs-a2', 1).click();
    await expect(page.locator('#countLegsA')).toHaveText('1/21 sets');

    await openApp(page, '#legsA');
    await expect(dot(page, 'legs-a2', 1)).toHaveClass(/done/);
    await expect(page.locator('#countLegsA')).toHaveText('1/21 sets');
    await tickWithoutNumbers(page, 'legs-a2', 2);

    await openPage(page, '/week');
    await expect(page.locator('#masterRingSets')).toHaveText('2/132 sets');
    await openHome(page, '#legsA');
    await expect(dot(page, 'legs-a2', 2)).toHaveClass(/done/);
    await expect(page.locator('#masterRingSets')).toHaveText('2/132 sets');
  });

  test('an old #link that reaches Train goes on to the page that holds that section', async ({ page }) => {
    await page.goto('/train#volume');
    await expect(page).toHaveURL(/\/learn\/volume$/);
    await expect(page.locator('#volume')).toBeVisible();

    await page.goto('/train#workoutPushB');
    await expect(page).toHaveURL(/\/train#pushB$/);
    await expect(page.locator('#pushB')).toHaveClass(/active/);

    await page.goto('/train#standards');
    await expect(page).toHaveURL(/\/program#standards$/);
    await expect(page.locator('#standards')).toBeInViewport();
  });

  test('old #links still scroll to their section on the long page', async ({ page }) => {
    await page.goto('/#anatomy');
    await expect(page.locator('#anatomy')).toBeInViewport();
  });

  test('/account moved to /you', async ({ request }) => {
    const res = await request.get('/account', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toBe('/you');
  });

  test('Train, Week and You stay out of search results; Program and Learn have addresses of their own', async ({ request }) => {
    for (const path of ['/train', '/week', '/you']) {
      expect(await (await request.get(path)).text(), path).toMatch(/<meta name="robots" content="noindex"/);
    }
    for (const path of ['/program', '/learn', '/learn/volume']) {
      const html = await (await request.get(path)).text();
      expect(html, path).not.toMatch(/name="robots" content="noindex/);
      expect(html, path).toContain(`<link rel="canonical" href="https://ecorche.app${path}"/>`);
    }
  });
});

test.describe('Program', () => {
  test("shows a day at a time: each exercise's sets × reps, RIR and muscles, opening to its detail", async ({ page }) => {
    await openPage(page, '/program');
    const tabs = page.locator('.program-day-tabs');
    await expect(tabs.getByRole('button')).toHaveText(['Legs A', 'Push A', 'Pull A', 'Legs B', 'Push B', 'Pull B']);
    await expect(tabs.getByRole('button', { name: 'Legs A' })).toHaveAttribute('aria-pressed', 'true');
    const cards = page.locator('.program-day .exercise-card');
    await expect(cards).toHaveCount(7);
    const squat = page.locator('.program-day .exercise-card[data-exercise="legs-a2"]');
    await expect(squat.locator('.meta-pill .value')).toHaveText(['3', '8-10', '1-2']);
    await expect(squat.locator('.muscle-tag')).toHaveText(['Quads', 'Glutes']);
    await expect(page.locator('.set-dot')).toHaveCount(0);

    await tabs.getByRole('button', { name: 'Push B' }).click();
    await expect(cards).toHaveCount(8);
    await expect(cards.first()).toHaveAttribute('data-exercise', 'push-b1');
    await expect(page.locator('.program-days')).toHaveAttribute('data-accent', 'push');
    await cards.first().locator('.exercise-header').click();
    await expect(cards.first()).toHaveClass(/expanded/);
    await expect(cards.first().locator('.detail-block').first()).toBeVisible();

    // The rules below: tempo, then rest, warm-up, progression and deload.
    await expect(page.locator('#tempo .tempo-card h3')).toHaveText(['Lower', 'Hold', 'Drive']);
    await expect(page.locator('#standards .tempo-card h3')).toHaveText(['Rest Periods', 'Warm-Up', 'Double Progression', 'Deload — Every 6th Week']);
  });

  test("opens on the day Train shows, and picking a day there leaves Train's alone", async ({ page }) => {
    await openApp(page, '#pullB');
    await goTo(page, 'Program');
    await expect(page.locator('.program-day-tabs').getByRole('button', { name: 'Pull B' })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.program-day-tabs').getByRole('button', { name: 'Legs A' }).click();
    await goTo(page, 'Train');
    await expect(page.locator('#pullB')).toHaveClass(/active/);
  });
});

test.describe('Learn', () => {
  test('lists five topics, and each page leads on to the next, then to Program', async ({ page }) => {
    await openPage(page, '/learn');
    await expect(page.locator('.learn-card-title')).toHaveText(['Tempo', 'Intensity', 'Volume', 'Anatomy', 'Sources']);
    await page.locator('.learn-card-title', { hasText: 'Tempo' }).click();

    const chain: [path: string, section: string, next: string][] = [
      ['/learn/tempo', '#protocol', 'Intensity'],
      ['/learn/intensity', '#gauge', 'Volume'],
      ['/learn/volume', '#volume', 'Anatomy'],
      ['/learn/anatomy', '#anatomy', 'Sources'],
      ['/learn/sources', '#sources', 'The program'],
    ];
    for (const [path, section, next] of chain) {
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.locator(section)).toBeVisible();
      // One heading per page (the page just left can still be in the document, hidden).
      await expect(page.locator('h1:visible')).toHaveCount(1);
      await expect(page.getByRole('link', { name: '← Learn' })).toHaveAttribute('href', '/learn');
      const nextLink = page.getByRole('navigation', { name: 'Keep reading' }).getByRole('link');
      await expect(nextLink).toContainText(next);
      await nextLink.click();
    }
    await expect(page).toHaveURL(/\/program$/);
  });

  test("Anatomy keeps its Push / Pull / Legs tabs, and Week's note links to Volume", async ({ page }) => {
    await openPage(page, '/learn/anatomy');
    await page.locator('#anatomyTabs').getByRole('button', { name: 'Push' }).click();
    await expect(page.locator('.anatomy-panel[data-group="push"]')).toBeVisible();
    await goTo(page, 'Week');
    await page.locator('.muscle-week-note').getByRole('link', { name: 'Learn → Volume' }).click();
    await expect(page).toHaveURL(/\/learn\/volume$/);
  });
});
