import { expect, test, type Page } from '@playwright/test';
import { days, exerciseByKey } from '../src/content/program';
import { card, dateKey, dot, enter, expand, goTo, openHome, openPage, repsBox, row, saved, seed, tickButton, tickWithoutNumbers, weightBox } from './helpers';

/**
 * Train's faster training flow (step 2 of the redesign; C1–C4 and C6 in the
 * redesign review log): one tap logs and ticks a set, Train opens on the
 * session to train next, the next exercise opens by itself, the rest timer
 * docks at the bottom saying what's next, and the science is a tap away in
 * "Form & science". The long page keeps the original site's flow.
 */

const today = dateKey(0);
const lastWeek = dateKey(-7);

/** Every set of a day, as ticked sets ("legs-a1-set1": true…), less any in `except`. */
function ticked(dayId: string, except: string[] = []): Record<string, boolean> {
  const day = days.find((d) => d.id === dayId)!;
  const keys = day.exerciseKeys.flatMap((k) => exerciseByKey[k].setDots.map((d) => `${k}-set${d.idx}`));
  return Object.fromEntries(keys.filter((k) => !except.includes(k)).map((k) => [k, true]));
}

const shownDay = (page: Page) => page.locator('.day-content.active');
const dock = (page: Page) => page.locator('#restTimer');
const panel = (page: Page) => page.locator('dialog.science-panel');

test.describe('Train opens on the session to train next (C2)', () => {
  test('a new week opens on Legs A; with Legs A done, on Push A; the address keeps no day until one is picked', async ({ page }) => {
    await openPage(page, '/train');
    await expect(shownDay(page)).toHaveAttribute('id', 'legsA');

    await seed(page, { doneMap: ticked('legsA') });
    await openPage(page, '/train');
    await expect(shownDay(page)).toHaveAttribute('id', 'pushA');
    await expect(page.locator('#sessionMinibar #mbDay')).toHaveText('Push Day A');
    await expect(page.locator('.tracker-day-card.active-day')).toContainText('Push Day A');
    await expect(page.locator('body')).toHaveAttribute('data-group', 'push');
    expect(new URL(page.url()).hash).toBe('');

    // A day the lifter picks goes into the address, as before.
    await page.locator('.tracker-day-card', { hasText: 'Leg Day B' }).click();
    await expect(shownDay(page)).toHaveAttribute('id', 'legsB');
    await expect(page).toHaveURL(/\/train#legsB$/);
  });

  test('a session under way comes first, even with an earlier one left unfinished', async ({ page }) => {
    await seed(page, {
      doneMap: { ...ticked('legsA', ['legs-a7-set3']), ...ticked('pushA'), 'pull-a1-set1': true, 'pull-a1-set2': true },
      extra: { hb_sessionTimerStarts_v1: JSON.stringify({ pullA: Date.now() - 20 * 60_000 }) },
    });
    await openPage(page, '/train');
    await expect(shownDay(page)).toHaveAttribute('id', 'pullA');
  });

  test('an unfinished session whose time ran out does not hold the week back', async ({ page }) => {
    await seed(page, { doneMap: ticked('legsA', ['legs-a7-set3']) });
    await openPage(page, '/train');
    await expect(shownDay(page)).toHaveAttribute('id', 'pushA');
  });

  test('until it has chosen, Train shows no session at all, so Legs A never flashes up first', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/train');
    await expect(page.locator('.session-strip')).toBeVisible();
    await expect(page.locator('#legsA')).toHaveCSS('opacity', '0');
    await expect(page.locator('#mbDay')).toHaveCSS('opacity', '0');
    await context.close();
  });

  test('a day in the address still wins', async ({ page }) => {
    await seed(page, { doneMap: ticked('legsA') });
    await openPage(page, '/train#pullB');
    await expect(shownDay(page)).toHaveAttribute('id', 'pullB');
  });

  test('coming back to Train from another page keeps the day', async ({ page }) => {
    await openPage(page, '/train#pushB');
    await goTo(page, 'Week');
    await goTo(page, 'Train');
    await expect(shownDay(page)).toHaveAttribute('id', 'pushB');
  });
});

test.describe('one tap logs and ticks a set (C1)', () => {
  test("the ✓ beside a set's boxes saves what they hold and ticks it", async ({ page }) => {
    await seed(page, { logMap: { 'legs-a1': { [lastWeek]: { 1: { w: '100', r: '8', rir: '' }, 2: { w: '100', r: '8', rir: '' } } } } });
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a1');
    await weightBox(page, 'legs-a1', 1).fill('105');
    await row(page, 'legs-a1', 1).locator('.log-rir').fill('1');
    await tickButton(page, 'legs-a1', 1).click();

    await expect(tickButton(page, 'legs-a1', 1)).toHaveAttribute('aria-pressed', 'true');
    await expect(dot(page, 'legs-a1', 1)).toHaveClass(/done/);
    expect((await saved(page)).logMap['legs-a1'][today]['1']).toMatchObject({ w: '105', r: '8', rir: '1', pr: true });
    await expect(row(page, 'legs-a1', 1).locator('.pr-persistent-badge')).toBeVisible();

    // With last time's numbers waiting in the boxes, one tap logs them as they are.
    await tickButton(page, 'legs-a1', 2).click();
    expect((await saved(page)).logMap['legs-a1'][today]['2']).toMatchObject({ w: '100', r: '8' });
  });

  test('with nothing typed, a tap puts the cursor in the weight box instead of saving a blank set', async ({ page }) => {
    await openPage(page, '/train#legsA');
    // A closed card's set button: the card opens, set 1's weight box gets the cursor, nothing is ticked.
    await dot(page, 'legs-a2', 1).click();
    await expect(card(page, 'legs-a2')).toHaveClass(/expanded/);
    await expect(weightBox(page, 'legs-a2', 1)).toBeFocused();
    await expect(dot(page, 'legs-a2', 1)).not.toHaveClass(/done/);
    await expect(row(page, 'legs-a2', 1).locator('.set-log-hint')).toHaveText('Type what you lifted, or tap ✓ again to tick it without numbers.');
    await expect(page.locator('#restTimer')).not.toHaveClass(/visible/);

    // Typing, then the ✓: saved and ticked.
    await page.keyboard.type('60');
    await expect(row(page, 'legs-a2', 1).locator('.set-log-hint')).toHaveCount(0);
    await repsBox(page, 'legs-a2', 1).fill('10');
    await tickButton(page, 'legs-a2', 1).click();
    await expect(dot(page, 'legs-a2', 1)).toHaveClass(/done/);
    expect((await saved(page)).logMap['legs-a2'][today]['1']).toMatchObject({ w: '60', r: '10' });

    // Or a second tap: ticked without numbers, and nothing logged.
    await tickButton(page, 'legs-a2', 2).click();
    await expect(weightBox(page, 'legs-a2', 2)).toBeFocused();
    await expect(dot(page, 'legs-a2', 2)).not.toHaveClass(/done/);
    await tickButton(page, 'legs-a2', 2).click();
    await expect(dot(page, 'legs-a2', 2)).toHaveClass(/done/);
    expect((await saved(page)).logMap['legs-a2'][today]['2']).toBeUndefined();
  });

  // A bug once: the day hidden until Train chose it (visibility: hidden) kept the inputs unfocusable a moment longer with reduced motion.
  test('with "reduce motion" on, a tap straight after Train opens still puts the cursor in the weight box', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPage(page, '/train#legsA');
    await dot(page, 'legs-a2', 1).click();
    await expect(weightBox(page, 'legs-a2', 1)).toBeFocused();
  });

  test('unticking keeps what was logged, and every ✓ has a screen-reader name', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a1');
    await enter(page, weightBox(page, 'legs-a1', 1), '90');
    await tickButton(page, 'legs-a1', 1).click();
    await tickButton(page, 'legs-a1', 1).click();
    await expect(dot(page, 'legs-a1', 1)).not.toHaveClass(/done/);
    expect((await saved(page)).logMap['legs-a1'][today]['1']).toMatchObject({ w: '90' });
    await expect(tickButton(page, 'legs-a1', 2)).toHaveAttribute('aria-label', 'Log Seated Machine Shoulder Press, set 2');
  });
});

test.describe('an open card starts with its boxes; the science is in "Form & science" (C6)', () => {
  test('the boxes come first, and the cues and research open in a panel', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a1');
    const inner = card(page, 'legs-a1').locator('.exercise-body-inner');
    await expect(inner.locator('.body-grid')).toHaveCount(0);
    await expect(inner.locator(':scope > :first-child')).toHaveClass(/set-log-panel/);
    await expect(inner.locator('.set-log-row')).toHaveCount(3);

    const button = card(page, 'legs-a1').getByRole('button', { name: 'Form & science' });
    // From the keyboard first: Safari doesn't focus a button that's clicked, so only then is there a focus to give back.
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('h3')).toHaveText('Seated Machine Shoulder Press');
    await expect(panel(page).locator('.detail-block h4').first()).toBeVisible();
    await expect(panel(page).locator('.activation-row').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await panel(page).getByRole('button', { name: 'Close' }).click();
    await expect(panel(page)).toBeHidden();

    await button.click();
    await page.mouse.click(5, 5); // the dimmed page around it
    await expect(panel(page)).toBeHidden();
  });

  test('in Workout Mode, Escape closes the panel and leaves Workout Mode on', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a1');
    await page.locator('#legsA .progress-kiosk-btn').click();
    await expect(page.locator('body')).toHaveClass(/kiosk-mode/);
    await card(page, 'legs-a1').getByRole('button', { name: 'Form & science' }).click();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(page.locator('body')).toHaveClass(/kiosk-mode/);
  });
});

test.describe('the next exercise opens by itself (C3)', () => {
  test("ticking the open exercise's last set opens the next one, at the top of the screen", async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a3');
    await tickWithoutNumbers(page, 'legs-a3', 1); // its only set
    await expect(card(page, 'legs-a3')).not.toHaveClass(/expanded/);
    await expect(card(page, 'legs-a4')).toHaveClass(/expanded/);
    await expect
      .poll(async () => (await card(page, 'legs-a4').boundingBox())!.y, { message: 'Romanian deadlifts scrolled up under the session bar' })
      .toBeLessThan(160);
  });

  test('after the last exercise, back to one that was skipped; at the end of the session the card folds away', async ({ page }) => {
    await seed(page, { doneMap: ticked('legsA', ['legs-a3-set1', 'legs-a7-set3']) });
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a7');
    await tickWithoutNumbers(page, 'legs-a7', 3);
    await expect(card(page, 'legs-a3')).toHaveClass(/expanded/);
    await expect(card(page, 'legs-a7')).not.toHaveClass(/expanded/);

    await tickWithoutNumbers(page, 'legs-a3', 1);
    await expect(page.locator('#legsA .exercise-card.expanded')).toHaveCount(0);
    await expect(page.locator('#restNext')).toHaveText('Session complete');
  });

  test('finishing an exercise from its closed card leaves the open card alone', async ({ page }) => {
    await seed(page, { logMap: { 'legs-a3': { [lastWeek]: { 1: { w: '200', r: '18', rir: '' } } } } });
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a2');
    await dot(page, 'legs-a3', 1).click(); // last week's numbers are in its boxes: one tap logs and ticks it, closed
    await expect(card(page, 'legs-a3')).toHaveClass(/exercise-complete/);
    await page.waitForTimeout(600);
    await expect(card(page, 'legs-a2')).toHaveClass(/expanded/);
    await expect(page.locator('#legsA .exercise-card.expanded')).toHaveCount(1);
    expect((await saved(page)).logMap['legs-a3'][today]['1']).toMatchObject({ w: '200', r: '18' });
  });
});

test.describe('the rest timer docks at the bottom and says what is next (C4)', () => {
  test('docked at the foot of the main column, with what is next, −15 / +15 and Skip; it carries on across pages', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a1');
    await tickWithoutNumbers(page, 'legs-a1', 1);
    await expect(dock(page)).toHaveClass(/visible/);
    await expect(page.locator('#restNext')).toHaveText('Next: Seated Machine Shoulder Press, set 2');

    // The window's own height (Safari's engine on Windows can scale the page). It slides up into place.
    const height = await page.evaluate(() => window.innerHeight);
    await expect.poll(async () => Math.abs((await dock(page).boundingBox())!.y + (await dock(page).boundingBox())!.height - height)).toBeLessThanOrEqual(1);
    const box = (await dock(page).boundingBox())!;
    expect(Math.round(box.x)).toBe(236); // the sidebar's width
    // The page keeps that much room at its foot.
    const room = await page.locator('#main').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
    expect(room).toBeGreaterThanOrEqual(Math.floor(box.height));

    const seconds = async () => {
      const [m, s] = (await page.locator('#rtTime').textContent())!.split(':').map(Number);
      return m * 60 + s;
    };
    const before = await seconds();
    await dock(page).getByRole('button', { name: 'Add 15 seconds' }).click();
    expect(await seconds()).toBeGreaterThanOrEqual(before + 13);

    await tickWithoutNumbers(page, 'legs-a1', 2);
    await expect(page.locator('#restNext')).toHaveText('Next: Seated Machine Shoulder Press, set 3');
    await goTo(page, 'Program');
    await expect(dock(page)).toHaveClass(/visible/);
    await expect(page.locator('#restNext')).toHaveText('Next: Seated Machine Shoulder Press, set 3');
    await dock(page).getByRole('button', { name: 'Skip' }).click();
    await expect(dock(page)).not.toHaveClass(/visible/);
    expect(await page.locator('#main').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))).toBe(0);
  });

  test('on a phone it sits on the tab bar and never covers the sets', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, '/train#legsA');
    await expand(page, 'legs-a7'); // the last exercise of the day
    await tickWithoutNumbers(page, 'legs-a7', 1);
    await expect(dock(page)).toHaveClass(/visible/);
    const tabBar = (await page.getByRole('navigation', { name: 'Main' }).boundingBox())!;
    // (It slides up into place, onto the tab bar.)
    await expect.poll(async () => Math.abs((await dock(page).boundingBox())!.y + (await dock(page).boundingBox())!.height - tabBar.y)).toBeLessThanOrEqual(2);
    const docked = (await dock(page).boundingBox())!;

    // No floating "?" over the ✓ buttons on Train (it's in the session bar), and the set to do next was brought up above the timer.
    await expect(page.locator('#standardsFab')).toBeHidden();
    const bottomOf = async (n: number) => {
      const b = (await row(page, 'legs-a7', n).boundingBox())!;
      return b.y + b.height;
    };
    await expect.poll(() => bottomOf(2)).toBeLessThanOrEqual(docked.y);

    // At the very end of the page, everything (the footer too) ends above it.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    expect(await bottomOf(3)).toBeLessThanOrEqual(docked.y);
    const footer = (await page.locator('.app-footer').boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(docked.y + 1);
  });
});

test.describe('the quick reference', () => {
  test('on Train it is in the session bar, not floating over the sets; other pages keep the floating "?"', async ({ page }) => {
    await openPage(page, '/train#legsA');
    await expect(page.locator('#standardsFab')).toBeHidden();
    await page.locator('#sessionMinibar').getByRole('button', { name: /^Quick reference/ }).click();
    await expect(page.locator('#standardsModalOverlay')).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#standardsModalOverlay')).not.toHaveClass(/open/);
    await goTo(page, 'Week');
    await expect(page.locator('#standardsFab')).toBeVisible();
    await page.locator('#standardsFab').click();
    await expect(page.locator('#standardsModalOverlay')).toHaveClass(/open/);
  });
});

test.describe('the long page keeps the original flow', () => {
  test('its cards open with the science first, one tap ticks a blank set, and its timer floats', async ({ page }) => {
    await openHome(page, '#legsA');
    await expand(page, 'legs-a1');
    const inner = card(page, 'legs-a1').locator('.exercise-body-inner');
    await expect(inner.locator(':scope > :first-child')).toHaveClass('body-grid');
    await expect(inner.locator('.set-log-tick')).toHaveCount(0);
    await expect(inner.getByRole('button', { name: 'Form & science' })).toHaveCount(0);

    await dot(page, 'legs-a1', 1).click();
    await expect(dot(page, 'legs-a1', 1)).toHaveClass(/done/);
    await expect(dock(page)).toHaveClass(/rest-timer/);
    await expect(dock(page)).toHaveClass(/visible/);
    await expect(page.locator('#restNext')).toHaveCount(0);
  });
});

test.describe('an exercise card from the keyboard', () => {
  for (const [where, open] of [
    ['Train', (page: Page) => openPage(page, '/train#legsA')],
    ['the long page', (page: Page) => openHome(page, '#legsA')],
  ] as const) {
    test(`its chevron is the button that opens it, so the set buttons aren't inside another button (${where})`, async ({ page }) => {
      await open(page);
      await expect(card(page, 'legs-a1').locator('.exercise-header')).not.toHaveAttribute('role', 'button');
      const chevron = card(page, 'legs-a1').locator('.expand-icon');
      await expect(chevron).toHaveAttribute('role', 'button');
      await expect(chevron).toHaveAttribute('aria-label', 'Details of Seated Machine Shoulder Press');
      await chevron.focus();
      await page.keyboard.press('Enter');
      await expect(chevron).toHaveAttribute('aria-expanded', 'true');
      await expect(card(page, 'legs-a1')).toHaveClass(/expanded/);
      await page.keyboard.press(' ');
      await expect(chevron).toHaveAttribute('aria-expanded', 'false');
    });
  }
});
