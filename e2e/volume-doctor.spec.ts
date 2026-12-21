import { expect, test } from '@playwright/test';
import { openPage, seed } from './helpers';
import { protocolPlan } from '../src/lib/routine/overrides';

for (const width of [390, 1280]) {
  for (const colorScheme of ['dark', 'light'] as const) {
    test.describe('Draft volume ' + width + ' ' + colorScheme, () => {
      test.use({ viewport: { width, height: 844 }, colorScheme });
      test('add a lift, change the prescription, check weekly sets and save', async ({ page }) => {
        await openPage(page, '/program');
        await page.locator('.program-day-tabs button').nth(1).click();
        await page.locator('.edit-day').click();
        await page.locator('.add-lift').click();
        const picker = page.getByRole('dialog', { name: 'Add exercise' });
        await expect(picker.locator('.picker-lift:disabled')).toHaveCount(8);
        await picker.getByRole('searchbox').fill('adjustable');
        await picker.locator('.picker-lift').click();
        await picker.getByText('Use this').click();
        const row = page.locator('.edit-list li').last();
        await expect(row).toContainText('Adjustable Cable Crossovers');
        await row.locator('.rx-chip').click();
        await row.getByLabel('Increase sets').click();
        await row.getByLabel('Decrease Reps minimum').click();
        await row.getByLabel('Increase Reps maximum').click();
        await row.locator('.rx-fail').last().click();
        await expect(row.locator('.rx-chip')).toContainText('4 × 11-16 · Failure');
        if (width < 1024) {
          await expect(page.locator('.doctor-open')).toContainText('Chest 18 → 22');
          await page.locator('.doctor-open').click();
        }
        const report = page.locator('.doctor-report:visible');
        await expect(report.locator('button.doctor-line')).toHaveCount(14);
        const chest = report.locator('[data-muscle="Chest"]');
        await expect(chest).toHaveAttribute('data-level', 'amber');
        await expect(chest.locator('strong')).toHaveText('22');
        await chest.click();
        await expect(report.locator('.doctor-note')).toContainText('High volume');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        if (width < 1024) await page.keyboard.press('Escape');
        expect(await page.evaluate(() => localStorage.getItem('hb_routine_v1'))).toBeNull();
        await page.locator('.edit-bar .edit-primary').click();
        const plan = await page.evaluate(() => JSON.parse(localStorage.getItem('hb_routine_v1')!).days.pushA);
        expect(plan.slots[8]).toMatchObject({ slot: 'push-a9', exercise: 'push-b4', sets: 4, reps: '11-16', rir: 'FAILURE' });
        await openPage(page, '/week');
        await page.locator('.muscle-week-row[data-muscle="Chest"] button').click();
        await expect(page.locator('.muscle-detail-plan')).toContainText('High volume');
        await page.getByRole('link', { name: 'Edit routine' }).click();
        await expect(page).toHaveURL(/program#routine$/);
        await expect(page.locator('.edit-day')).toBeVisible();
      });
    });
  }
}

test('steppers respect limits, failure restores the range, and Cancel discards the draft', async ({ page }) => {
  const pushA = protocolPlan('pushA');
  pushA.slots[0] = { ...pushA.slots[0], sets: 12, reps: '1-50', rir: '0-5' };
  await seed(page, { extra: { hb_routine_v1: JSON.stringify({ v: 1, days: { pushA } }) } });
  await openPage(page, '/program');
  await page.locator('.program-day-tabs button').nth(1).click();
  await page.locator('.edit-day').click();
  const row = page.locator('.edit-list li').first();
  await row.locator('.rx-chip').click();
  for (const name of ['Increase sets', 'Decrease Reps minimum', 'Increase Reps maximum', 'Decrease RIR minimum', 'Increase RIR maximum']) {
    await expect(row.getByLabel(name)).toBeDisabled();
  }
  const failure = row.getByRole('button', { name: 'Reps to failure' });
  await failure.click();
  await expect(row.locator('.rx-chip')).toContainText('To Fail');
  await failure.click();
  await expect(row.locator('.rx-chip')).toContainText('1-50');
  await row.getByLabel('Decrease sets').click();
  await page.locator('.edit-bar').getByText('Cancel').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hb_routine_v1')!).days.pushA)).toEqual(pushA);
});

test('losing a muscle is red but never blocks Save, Week shows 0% and structured sets stay locked', async ({ page }) => {
  const pushB = protocolPlan('pushB');
  pushB.slots = pushB.slots.slice(4);
  await seed(page, { extra: { hb_routine_v1: JSON.stringify({ v: 1, days: { pushB } }) } });
  await openPage(page, '/program');
  await page.locator('.edit-day').click();
  await expect(page.locator('.edit-list li').filter({ hasText: 'Calf Routine' })).toContainText('Fixed pattern');
  await page.locator('.edit-bar').getByText('Cancel').click();
  await page.locator('.program-day-tabs button').nth(1).click();
  await page.locator('.edit-day').click();
  for (let i = 0; i < 4; i++) await page.locator('.remove-lift').first().click();
  await expect(page.locator('.doctor-side [data-muscle="Chest"]')).toHaveAttribute('data-level', 'red');
  await page.locator('.edit-bar .edit-primary').click();
  await openPage(page, '/week');
  await page.locator('.muscle-week-row[data-muscle="Chest"] button').click();
  await expect(page.locator('.muscle-detail-sets em')).toHaveText('0%');
  await expect(page.locator('.muscle-detail-plan')).toContainText('No sets');
});
