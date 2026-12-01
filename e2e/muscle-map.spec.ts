import { expect, test, type Page } from '@playwright/test';
import { openPage, seed } from './helpers';

/**
 * The muscle map (C9 and U3 in the redesign review): the form demos' lifter
 * from the front and the back, on Program's exercise cards (the muscles each
 * works) and on Week (each muscle as bright as the share of its sets done).
 */

const chestOnWeek = (page: Page) => page.locator('.week-map svg').first().locator('path.fd-t-chest').first();
const opacity = (page: Page) => chestOnWeek(page).evaluate((el) => Number(getComputedStyle(el).opacity));

test("Program's exercise cards show the muscles each one works", async ({ page }) => {
  await openPage(page, '/program');
  const map = page.locator('[data-exercise="legs-a2"] .card-map');
  await expect(map).toHaveAttribute('aria-label', 'Works: Quads, Glutes');
  await expect(map.locator('svg')).toHaveCount(2);
  await expect(map.locator('path.fd-t-quad').first()).toBeAttached();
  await expect(map.locator('path.fd-t-glute').first()).toBeAttached();
  await expect(map.locator('path.fd-t-chest')).toHaveCount(0);
});

test("Week's figure lights a muscle as its sets get done", async ({ page }) => {
  await openPage(page, '/week');
  await expect(page.locator('.week-map')).toBeVisible();
  const untouched = await opacity(page);
  expect(untouched).toBeLessThan(0.2);

  // Push A's chest work done: 9 of the week's 18 chest sets
  const done: Record<string, boolean> = {};
  for (const [key, sets] of [
    ['push-a1', 3],
    ['push-a2', 1],
    ['push-a3', 3],
    ['push-a4', 2],
  ] as const)
    for (let i = 1; i <= sets; i++) done[`${key}-set${i}`] = true;
  const fresh = await page.context().newPage();
  await seed(fresh, { doneMap: done });
  await openPage(fresh, '/week');
  await expect(fresh.locator('[data-muscle="Chest"] .muscle-week-count')).toContainText('9');
  await expect.poll(() => opacity(fresh)).toBeGreaterThan(0.5);
});
