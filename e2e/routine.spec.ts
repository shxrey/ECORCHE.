import { expect, test, type Page } from '@playwright/test';
import { addExercise, removeSlot, swapExercise, type EditResult } from '../src/lib/routine/edit';
import { protocolPlan, savedRoutine, type DayPlan } from '../src/lib/routine/overrides';
import { card, confirmDialog, dateKey, dot, enter, expand, openApp, openHome, openPage, reload, saved, seed, tickWithoutNumbers, weightBox, type Seed } from './helpers';

/**
 * Train and Week follow the lifter's own routine (docs/custom-routines.md,
 * PR 4), loaded here straight into storage, as the Program editor will save
 * it. Push A: the flyes swapped for crossovers, the cable crunches removed,
 * Bayesian curls added (push-a9). Legs A: only its first two exercises.
 * 117 sets a week instead of 132. The long page keeps the protocol.
 */

const plan = (result: EditResult): DayPlan => {
  if (!result.ok) throw new Error(`refused: ${result.refused}`);
  return result.plan;
};
const pushA = plan(addExercise('pushA', plan(removeSlot(plan(swapExercise(protocolPlan('pushA'), 'push-a4', 'push-b4')), 'push-a8')), 'pull-a7'));
const legsA: DayPlan = { v: 1, slots: protocolPlan('legsA').slots.slice(0, 2) };
const ROUTINE = JSON.stringify(savedRoutine({ v: 1, days: { pushA, legsA } }));

const withRoutine = (page: Page, s: Seed = {}) => seed(page, { ...s, extra: { hb_routine_v1: ROUTINE, ...s.extra } });
const cardsOf = (page: Page, day: string) => page.locator(`#${day} .exercise-card`);
const shownDay = (page: Page) => page.locator('.day-content.active');
const allSets = (key: string, sets: number) => Object.fromEntries(Array.from({ length: sets }, (_, i) => [`${key}-set${i + 1}`, true]));

test('Train swaps the open lift permanently and Undo restores its tick and log inputs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const yesterday = dateKey(-1);
  const history = {
    logMap: {
      'push-a4': { [yesterday]: { 1: { w: '15', r: '10', rir: '' } } },
      'push-b4': { [yesterday]: { 1: { w: '20', r: '12', rir: '' } } },
    },
    notesMap: { 'push-a4': { [yesterday]: 'Original' } },
    sessionsMap: { [yesterday]: 4 },
  };
  await seed(page, { ...history, doneMap: { 'push-a4-set1': true } });
  await openApp(page, '#pushA');
  const lift = card(page, 'push-a4');
  await expand(page, 'push-a4');
  const original = await lift.locator('h3').innerText();
  const swap = async () => {
    await lift.getByRole('button', { name: 'Swap' }).click();
    const picker = page.getByRole('dialog', { name: 'Swap exercise' });
    await picker.getByRole('searchbox').fill('adjustable');
    await picker.locator('.picker-lift').filter({ hasText: 'Adjustable Cable Crossovers' }).click();
    await expect(picker.locator('.swap-notice')).toBeVisible();
    await picker.getByText('Use this').click();
    await expect(lift.locator('h3')).toContainText('Adjustable Cable Crossovers');
    await expect(dot(page, 'push-a4', 1)).not.toHaveClass(/done/);
    await expect(weightBox(page, 'push-a4', 1)).toHaveValue('20');
  };
  await swap();
  const undo = page.locator('.toast button');
  await expect(undo).toBeInViewport({ ratio: 1 });
  await undo.click();
  await expect(lift.locator('h3')).toHaveText(original);
  await expect(dot(page, 'push-a4', 1)).toHaveClass(/done/);
  await expect(weightBox(page, 'push-a4', 1)).toHaveValue('15');
  expect(await saved(page)).toMatchObject(history);
  await swap();
  await reload(page);
  await expect(lift.locator('h3')).toContainText('Adjustable Cable Crossovers');
  await expect(dot(page, 'push-a4', 1)).not.toHaveClass(/done/);
  expect(await saved(page)).toMatchObject(history);
});

test('personal counts follow edited days across pages and Reset all supports Undo', async ({ page }) => {
  await withRoutine(page, { doneMap: { 'push-a4-set1': true } });
  const summary = 'Your routine: 41 exercises · 117 sets';
  for (const path of ['/train#pushA', '/week', '/program', '/you']) {
    await openPage(page, path);
    await expect(page.getByText(summary, { exact: true })).toBeVisible();
  }
  const row = page.locator('.routine-setting');
  await expect(row).toContainText('Customised: 2 days');
  await row.getByText('Reset all').click();
  await confirmDialog(page);
  await expect(row).toContainText('Routine: ÉCORCHÉ protocol');
  expect((await saved(page)).doneMap['push-a4-set1']).toBeFalsy();
  await page.locator('.toast button').click();
  await reload(page);
  await expect(row).toContainText(summary);
  expect((await saved(page)).doneMap['push-a4-set1']).toBe(true);
});

test('Reset all preserves edits saved in another tab during confirmation', async ({ page, context }) => {
  await withRoutine(page);
  await openPage(page, '/you');
  const other = await context.newPage();
  await openPage(other, '/program');
  const row = page.locator('.routine-setting');
  await row.getByText('Reset all').click();
  await expect(page.locator('#confirmModalOverlay')).toHaveClass(/open/);
  await other.locator('.edit-day').click();
  await other.locator('.remove-lift').last().click();
  await other.locator('.edit-primary').click();
  await expect(other.locator('.program-day-facts')).toContainText('1 exercise ·');
  await expect(row).toContainText('40 exercises');
  await confirmDialog(page);
  await expect(page.locator('.toast')).toContainText('Your routine changed');
  await reload(page);
  await expect(row).toContainText('40 exercises');
  await expect(row).toContainText('Customised: 2 days');
});

test('a newer routine day cannot be swapped or reset from this app', async ({ page }) => {
  await seed(page, { extra: { hb_routine_v1: JSON.stringify({ v: 1, days: { pushA: { v: 2, slots: [] } } }) } });
  await openApp(page, '#pushA');
  await expand(page, 'push-a4');
  await expect(card(page, 'push-a4').locator('.train-swap')).toHaveCount(0);
  await expect(card(page, 'push-a4').locator('.swap-notice')).toBeVisible();
  await openPage(page, '/you');
  await expect(page.locator('.routine-setting')).toContainText('Update the app');
  await expect(page.locator('.routine-setting button')).toHaveCount(0);
});

test.describe("Train follows the lifter's routine", () => {
  test('draws the edited day: the swap in its slot, the added exercise last, the removed one gone, and the totals', async ({ page }) => {
    await withRoutine(page);
    await openApp(page, '#pushA');
    await expect(cardsOf(page, 'pushA')).toHaveCount(8);
    expect(await cardsOf(page, 'pushA').evaluateAll((cards) => cards.map((c) => (c as HTMLElement).dataset.exercise))).toEqual([
      'push-a1', 'push-a2', 'push-a3', 'push-a4', 'push-a5', 'push-a6', 'push-a7', 'push-a9',
    ]);
    await expect(cardsOf(page, 'pushA').locator('.exercise-number')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8']);
    await expect(card(page, 'push-a4').locator('h3')).toHaveText('Adjustable Cable Crossovers (Fly Movement)');
    await expect(card(page, 'push-a4').locator('.set-dot')).toHaveCount(2);
    await expect(card(page, 'push-a9').locator('h3')).toHaveText('Face-Away Bayesian Cable Curls (S-Tier Stretch)');
    await expect(card(page, 'push-a9').locator('.set-dot')).toHaveCount(3);
    await expect(page.locator('#countPushA')).toHaveText('0/21 sets');
    await expect(page.locator('#countLegsA')).toHaveText('0/6 sets');
    await expect(page.locator('.app-meter')).toContainText('0 / 117 sets');
    // The days nobody edited are the protocol's.
    await expect(cardsOf(page, 'pushB')).toHaveCount(8);
    await expect(page.locator('#countPushB')).toHaveText('0/21 sets');
  });

  test("an added exercise's sets count everywhere and stay after a reload; logs go to the exercise, not its slot", async ({ page }) => {
    const yesterday = dateKey(-1);
    await withRoutine(page, { logMap: { 'push-b4': { [yesterday]: { 1: { w: '20', r: '12', rir: '' } } }, 'push-a4': { [yesterday]: { 1: { w: '15', r: '10', rir: '' } } } } });
    await openApp(page, '#pushA');
    await expand(page, 'push-a4');
    // The crossovers' history, not the flyes'.
    await expect(page.locator('#lastSession-push-a4')).toHaveText('Last session: 20kg × 12');
    await expect(weightBox(page, 'push-a4', 1)).toHaveValue('20');
    await enter(page, weightBox(page, 'push-a4', 1), '22.5');
    const log = (await saved(page)).logMap;
    expect(log['push-b4'][dateKey(0)]['1']).toMatchObject({ w: '22.5', r: '12' });
    expect(Object.keys(log['push-a4'])).toEqual([yesterday]);

    await tickWithoutNumbers(page, 'push-a9', 1);
    await expect(page.locator('#countPushA')).toHaveText('1/21 sets');
    await expect(page.locator('.app-meter')).toContainText('1 / 117 sets');
    await reload(page);
    await expect(dot(page, 'push-a9', 1)).toHaveClass(/done/);
    await expect(page.locator('#countPushA')).toHaveText('1/21 sets');
    await openPage(page, '/week');
    await expect(page.locator('#masterRingSets')).toHaveText('1/117 sets');
  });

  test("a link to an added exercise opens its day and its card, straight from a fresh load", async ({ page }) => {
    await withRoutine(page);
    await openPage(page, '/train#push-a9');
    await expect(shownDay(page)).toHaveAttribute('id', 'pushA');
    await expect(page).toHaveURL(/\/train#pushA$/);
    await expect(card(page, 'push-a9').locator('.expand-icon')).toHaveAttribute('aria-expanded', 'true');
  });

  test("opens on the session to do next by the lifter's own days", async ({ page }) => {
    // Every set of the shortened Legs A, its timer still running: by the protocol it'd be under way (5 exercises
    // left), by the routine it's finished, so Train moves on to Push A.
    await withRoutine(page, {
      doneMap: { ...allSets('legs-a1', 3), ...allSets('legs-a2', 3) },
      extra: { hb_sessionTimerStarts_v1: JSON.stringify({ legsA: Date.now() - 50 * 60_000 }) },
    });
    await openPage(page, '/train');
    await expect(shownDay(page)).toHaveAttribute('id', 'pushA');
    await expect(page.locator('#countLegsA')).toHaveText('6/6 sets');
  });
});

test.describe("Week follows the lifter's routine", () => {
  test("its ring, its muscles and their exercises are the routine's, and an exercise there opens on Train", async ({ page }) => {
    await withRoutine(page, { doneMap: { 'push-a9-set1': true, 'push-a9-set2': true } });
    await openPage(page, '/week');
    await expect(page.locator('#masterRingSets')).toHaveText('2/117 sets');
    const biceps = page.locator('[data-muscle="Biceps"]');
    await biceps.locator('button').click();
    await page.mouse.move(1, 1);
    const detail = page.locator('.muscle-detail');
    await expect(detail.locator('h3')).toHaveText('Biceps + Brachialis');
    await expect(detail.locator('.muscle-detail-sets strong')).toHaveText('2');
    await expect(detail.locator('.muscle-detail-lifts a[href="/train#push-a9"]')).toBeVisible();
    await detail.locator('.muscle-detail-lifts a[href="/train#push-a9"]').click();
    await expect(page).toHaveURL(/\/train#pushA$/);
    await expect(card(page, 'push-a9').locator('.expand-icon')).toHaveAttribute('aria-expanded', 'true');
  });
});

test.describe('on a phone set to light', () => {
  test.use({ colorScheme: 'light', viewport: { width: 390, height: 844 } });

  test("Train and Week draw the routine, light, with nothing sliding sideways", async ({ page }) => {
    await withRoutine(page, { doneMap: { 'push-a9-set1': true } });
    await openApp(page, '#pushA');
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
    await expect(card(page, 'push-a9')).toBeVisible();
    await card(page, 'push-a9').scrollIntoViewIfNeeded();
    await expect(card(page, 'push-a9').locator('h3')).toHaveText('Face-Away Bayesian Cable Curls (S-Tier Stretch)');
    await expect(dot(page, 'push-a9', 1)).toHaveClass(/done/);
    await expect(page.locator('#countPushA')).toHaveText('1/21 sets');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await openPage(page, '/week');
    await expect(page.locator('#masterRingSets')).toHaveText('1/117 sets');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("the long page keeps the protocol, whatever the routine saved on the device", async ({ page }) => {
  await withRoutine(page);
  await openHome(page, '#pushA');
  await expect(cardsOf(page, 'pushA')).toHaveCount(8);
  await expect(card(page, 'push-a4').locator('h3')).toContainText('Slight-Incline Cable Bench Flyes');
  await expect(card(page, 'push-a8')).toHaveCount(1);
  await expect(card(page, 'push-a9')).toHaveCount(0);
  await expect(page.locator('#masterRingSets')).toHaveText('0/132 sets');
});
