import { expect, test, type Page } from '@playwright/test';
import { confirmDialog, dateKey, openPage, reload, saved, seed } from './helpers';

const routine = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('hb_routine_v1') ?? '{"days":{}}').days);
const push = (page: Page) => page.locator('.program-day-tabs').getByRole('button', { name: 'Push A' });
const editor = (page: Page) => page.locator('.day-editor');

for (const width of [390, 1280]) {
  for (const colorScheme of ['dark', 'light'] as const) {
    test.describe('Program ' + width + ' ' + colorScheme, () => {
      test.use({ viewport: { width, height: 844 }, colorScheme });
      test('draft, cancel, reorder, swap, save, undo and reset', async ({ page }) => {
        const logMap = { 'push-b4': { [dateKey(-1)]: { 1: { w: '22', r: '10' } } } };
        await seed(page, { doneMap: { 'push-a4-set1': true }, logMap });
        await openPage(page, '/program');
        await push(page).click();
        const edit = page.locator('.edit-day');
        const rows = editor(page).locator('li');
        const save = editor(page).getByText('Save', { exact: true });
        await edit.click();
        await expect(save).toBeDisabled();
        await rows.first().locator('.remove-lift').click();
        await expect(rows).toHaveCount(7);
        await editor(page).getByText('Cancel').click();
        expect(await routine(page)).toEqual({});
        await edit.click();
        const first = await rows.first().locator('strong').innerText();
        await rows.first().getByLabel(/Move .* down/).click();
        await expect(rows.nth(1).locator('strong')).toHaveText(first);
        await rows.last().locator('.remove-lift').click();
        await rows.nth(3).locator('.swap-lift').click();
        const picker = page.locator('.exercise-picker');
        await expect(picker.getByText('Best matches')).toBeVisible();
        await expect(picker.locator('.picker-lift:disabled').first()).toBeDisabled();
        await picker.getByRole('searchbox').fill('nonsense');
        await expect(picker.getByText(/No exercises/)).toBeVisible();
        await picker.getByRole('searchbox').fill('adjust cross');
        const match = picker.locator('.picker-lift');
        await expect(match).toContainText('Also on Push B');
        await expect(match).toContainText('22kg × 10');
        await match.click();
        await expect(picker.locator('.swap-plan')).toContainText('2 × 10-12');
        await expect(picker.locator('.fd')).toBeVisible();
        await expect(picker.locator('.body-grid')).toBeVisible();
        expect(await picker.evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
        await picker.getByText('Use this').click();
        expect(await routine(page)).toEqual({});
        await expect(rows.nth(3)).toContainText('Adjustable Cable Crossovers');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await save.click();
        const plan = (await routine(page)).pushA;
        expect(plan.slots).toHaveLength(7);
        expect(plan.slots[0].slot).toBe('push-a2');
        expect(plan.slots[3]).toMatchObject({ slot: 'push-a4', exercise: 'push-b4' });
        expect((await saved(page)).doneMap['push-a4-set1']).toBeUndefined();
        await page.locator('.toast button').click();
        expect(await routine(page)).toEqual({});
        expect((await saved(page)).doneMap['push-a4-set1']).toBe(true);
        await edit.click();
        await rows.last().locator('.remove-lift').click();
        await save.click();
        await reload(page);
        await expect(page.locator('html')).toHaveAttribute('data-routine', '');
        await expect(page.getByRole('heading', { name: 'Your Routine' })).toBeVisible();
        await expect(push(page)).toHaveAttribute('data-edited', 'true');
        await push(page).click();
        await edit.click();
        await editor(page).getByText('Reset day to ÉCORCHÉ').click();
        await confirmDialog(page);
        expect(await routine(page)).toEqual({});
        expect((await saved(page)).logMap).toEqual(logMap);
      });
    });
  }
}

test('desktop drag, Escape, and a change from another tab while editing', async ({ page, context }) => {
  await openPage(page, '/program');
  const other = await context.newPage();
  await openPage(other, '/program');
  await page.bringToFront();
  await page.locator('.edit-day').click();
  const rows = page.locator('.edit-list li');
  const first = await rows.first().locator('strong').innerText();
  await expect(rows.nth(2)).toBeInViewport();
  await rows.first().locator('.edit-position').dragTo(rows.nth(2));
  await expect(rows.nth(2).locator('strong')).toHaveText(first);
  await rows.first().locator('.swap-lift').click();
  await page.locator('.picker-lift:enabled').first().click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.exercise-picker')).toHaveCount(0);
  await other.locator('.edit-day').click();
  await other.locator('.remove-lift').last().click();
  await other.locator('.edit-primary').click();
  await expect(editor(page).getByRole('alert')).toContainText('changed');
  await expect(page.locator('.edit-primary')).toBeDisabled();
  await editor(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.program-day .exercise-card')).toHaveCount(6);
});

test('a newer day is read-only', async ({ page }) => {
  await seed(page, { extra: { hb_routine_v1: JSON.stringify({ v: 1, days: { legsA: { v: 2, slots: [] } } }) } });
  await openPage(page, '/program');
  await expect(page.getByText('Update the app to edit this day.')).toBeVisible();
  await expect(page.locator('.edit-day')).toHaveCount(0);
});
