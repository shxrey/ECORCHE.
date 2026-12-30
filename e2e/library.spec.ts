import { expect, test, type Page } from '@playwright/test';
import { openPage, reload } from './helpers';

/**
 * Phase 2 (docs/custom-routines.md): the bigger exercise library in the
 * picker, Form & science without a demo (the muscles on the figure), and the
 * lifter's own exercises, made in the picker and kept on You.
 */

const routine = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('hb_routine_v1') ?? '{"days":{}}').days);
const own = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('hb_custom_exercises_v1') ?? '{"v":1,"items":{}}').items);
const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function swapOnPushA(page: Page, row: number) {
  await openPage(page, '/program');
  await page.locator('.program-day-tabs').getByRole('button', { name: 'Push A' }).click();
  await page.locator('.edit-day').click();
  await page.locator('.day-editor li').nth(row).locator('.swap-lift').click();
  const picker = page.locator('.exercise-picker');
  await expect(picker.getByText('Best matches')).toBeVisible();
  return picker;
}

for (const width of [390, 1280]) {
  for (const colorScheme of ['dark', 'light'] as const) {
    test.describe('Library ' + width + ' ' + colorScheme, () => {
      test.use({ viewport: { width, height: 844 }, colorScheme });

      test('the picker searches the library, plays the demos and swaps a lift in', async ({ page }) => {
        test.slow(); // both demos play in 3D where the browser can: its first drawing takes a while with other tests running
        const picker = await swapOnPushA(page, 0);
        // the library's incline presses are among the best matches for Push A's first press
        await expect(picker.locator('section').first().getByText('Incline Barbell Bench Press')).toBeVisible();
        const search = picker.getByRole('searchbox');
        await search.fill('hack');
        const hack = picker.locator('.picker-lift');
        await expect(hack).toHaveCount(1);
        await expect(hack).toContainText('Hack Squat');
        await expect(hack).toContainText('Machine');
        await expect(hack.locator('.demo-label')).toHaveText('Demo');
        await hack.click();
        await expect(picker.locator('.fd').first()).toBeVisible();
        await expect(picker.locator('.fd-player')).toBeVisible();
        await expect(picker.locator('.fd-draft')).toHaveCount(0);
        await expect(picker.locator('.fd-map')).toHaveCount(0);
        await picker.getByText('← Back').click();

        await search.fill('pendulum');
        await expect(picker.locator('.picker-lift')).toHaveCount(1);
        await expect(picker.locator('.picker-lift .demo-label')).toHaveText('Demo');
        await picker.locator('.picker-lift').click();
        await expect(picker.locator('.picker-detail h3')).toContainText('Pendulum Squat');
        await expect(picker.locator('.fd-player')).toBeVisible();
        await expect(picker.locator('.fd-map')).toHaveCount(0);
        await expect(picker.locator('.body-grid')).toContainText('Illustrative % of MVIC');
        expect(await picker.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
        await picker.getByText('Use this').click();
        await expect(page.locator('.day-editor li').first()).toContainText('Pendulum Squat');
        await page.locator('.day-editor').getByText('Save', { exact: true }).click();
        const plan = (await routine(page)).pushA;
        expect(plan.slots[0]).toMatchObject({ slot: 'push-a1', exercise: 'pendulum-squat' });
        expect(await fitsWidth(page)).toBe(true);

        // after a reload the day still holds it: the library is there on every app page
        await reload(page);
        await page.locator('.program-day-tabs').getByRole('button', { name: 'Push A' }).click();
        await expect(page.locator('#main')).toContainText('Pendulum Squat');
      });

      test('make your own exercise in the picker, then edit, archive and restore it on You', async ({ page }) => {
        const picker = await swapOnPushA(page, 3);
        await picker.getByRole('searchbox').fill('Viking Row');
        await expect(picker.getByText(/No exercises match/)).toBeVisible();
        await picker.locator('.picker-own').click();
        const form = picker.locator('.own-form');
        await expect(form.getByLabel('Name')).toHaveValue('Viking Row');
        await form.getByRole('button', { name: 'Create' }).click();
        await expect(form.getByRole('alert')).toHaveText('Pick at least one muscle it trains.');
        await form.getByRole('button', { name: 'Back', exact: true }).click();
        await form.getByRole('button', { name: 'Biceps' }).click();
        await expect(form.getByRole('button', { name: /Back · main/ })).toHaveAttribute('aria-pressed', 'true');
        await form.getByLabel('Equipment').selectOption('machine');
        await form.getByLabel(/Cues/).fill('Seat at 4. <b>Squeeze</b>');
        expect(await picker.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
        await form.getByRole('button', { name: 'Create' }).click();

        // its Form & science: no demo, so the muscles it trains on the figure, then its cues as typed
        await expect(picker.locator('.picker-detail h3')).toContainText('Viking Row');
        const map = picker.locator('.fd-map');
        await expect(map).toBeVisible();
        await expect(map.locator('.muscle-map')).toHaveAttribute('aria-label', /Works: .*Biceps/);
        await expect(map).toContainText('No animated demo for this exercise yet');
        await expect(picker.locator('.fd-player')).toHaveCount(0);
        await expect(picker.locator('.body-grid')).toContainText('Seat at 4. <b>Squeeze</b>');
        await expect(picker.locator('.body-grid b')).toHaveCount(0);
        await picker.getByText('Use this').click();
        await page.locator('.day-editor').getByText('Save', { exact: true }).click();
        const items = await own(page);
        const [id] = Object.keys(items);
        expect(id).toMatch(/^u-[a-z0-9]{8}$/);
        expect(items[id]).toEqual({ v: 1, name: 'Viking Row', muscles: ['back', 'biceps'], equipment: 'machine', cues: 'Seat at 4. <b>Squeeze</b>' });
        expect((await routine(page)).pushA.slots[3]).toMatchObject({ slot: 'push-a4', exercise: id });

        // it shows in the picker under its main muscle, marked as yours
        await page.locator('.edit-day').click();
        await page.locator('.day-editor li').nth(0).locator('.swap-lift').click();
        await picker.getByRole('searchbox').fill('viking');
        await expect(picker.locator('.picker-lift', { hasText: 'Viking Row' })).toContainText('Yours');
        await picker.getByRole('button', { name: 'Close picker' }).first().click();
        await page.locator('.day-editor').getByText('Cancel').click();

        await openPage(page, '/you');
        const list = page.getByRole('list', { name: 'Your exercises' });
        await expect(list).toContainText('Viking Row');
        await expect(list).toContainText('Machine');
        await page.getByRole('button', { name: 'Edit Viking Row' }).click();
        await page.locator('.own-form').getByLabel('Name').fill('Hammer Strength Row');
        await page.locator('.own-form').getByRole('button', { name: 'Save changes' }).click();
        await expect(list).toContainText('Hammer Strength Row');
        await page.getByRole('button', { name: 'Archive Hammer Strength Row' }).click();
        await expect(page.getByRole('list', { name: 'Your exercises' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Archived (1)' }).click();
        await page.getByRole('list', { name: 'Archived exercises' }).getByRole('button', { name: 'Restore' }).click();
        await expect(page.getByRole('list', { name: 'Your exercises' })).toContainText('Hammer Strength Row');
        expect((await own(page))[id]).toEqual({ v: 1, name: 'Hammer Strength Row', muscles: ['back', 'biceps'], equipment: 'machine', cues: 'Seat at 4. <b>Squeeze</b>' });
        expect(await fitsWidth(page)).toBe(true);

        // the day holding it shows the new name
        await openPage(page, '/program');
        await page.locator('.program-day-tabs').getByRole('button', { name: 'Push A' }).click();
        await expect(page.locator('#main')).toContainText('Hammer Strength Row');
      });
    });
  }
}
