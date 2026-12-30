import { expect, test, type Page } from '@playwright/test';
import { card, expand, openPage, withoutWebGL } from './helpers';

/**
 * The form demos (U2 in the redesign review): at the top of an exercise's
 * "Form & science" on Train, the lift drawn at the program's tempo, with
 * numbered steps and the common mistakes. Only checked demos show on the
 * live site (src/content/formDemos/index.ts, unit-tested); the test build
 * also shows any still waiting to be checked (NEXT_PUBLIC_FORM_DEMO_DRAFTS=1,
 * playwright.config.ts), marked as drafts.
 */

const demo = (page: Page) => page.locator('dialog.science-panel .fd-player');

async function openDemo(page: Page, day: string, exKey: string) {
  await openPage(page, `/train#${day}`);
  await expand(page, exKey);
  await card(page, exKey).getByRole('button', { name: 'Form & science' }).click();
  await expect(demo(page)).toBeVisible();
}

test('the shoulder press demo plays at the program tempo, jumps to its steps and shows its mistakes', async ({ page }) => {
  await withoutWebGL(page); // the flat drawing's player: this lift also plays in 3D (form-demo-3d.spec.ts)
  await openDemo(page, 'legsA', 'legs-a1');
  // two views, drawn; it waits, paused in the stretch, until Play
  await expect(demo(page).getByRole('img')).toHaveCount(2);
  await expect(demo(page).locator('.fd-view path').first()).toBeAttached();
  const phase = demo(page).locator('.fd-phase-name');
  await expect(phase).toHaveText('Hold');
  await page.waitForTimeout(400);
  await expect(phase).toHaveText('Hold');

  await demo(page).getByRole('button', { name: 'Play' }).click();
  await expect(demo(page).getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  await expect(phase).toHaveText('Press');
  await expect(phase).toHaveText('Lower');
  await expect(demo(page).locator('.fd-phase-count')).toHaveText(/^[123]$/);
  await demo(page).getByRole('button', { name: 'Pause' }).click();

  // a step shows its moment
  const top = demo(page).getByRole('button', { name: /^4\s*Top/ });
  await top.click();
  await expect(phase).toHaveText('Press');
  await expect(top).toHaveAttribute('aria-current', 'step');
  await expect(demo(page).locator('.fd-read').first()).toContainText('Elbow bend');

  // the mistakes, over a dashed outline of the right form
  const chips = demo(page).getByRole('radiogroup', { name: 'Show' });
  await chips.getByRole('radio', { name: 'Elbows flared' }).click();
  await expect(demo(page)).toContainText('Elbows point straight out to the sides');
  await expect(demo(page).locator('.fd-ghost').first()).toBeAttached();
  await expect(demo(page).locator('.fd-status')).toHaveText(/Mistake shown/);
  // arrow keys move along the chips (focused from the keyboard: Safari doesn't focus a clicked button)
  await chips.getByRole('radio', { name: 'Elbows flared' }).focus();
  await page.keyboard.press('ArrowRight');
  const arched = chips.getByRole('radio', { name: 'Back arched' });
  await expect(arched).toBeFocused();
  await expect(arched).toHaveAttribute('aria-checked', 'true');
  await expect(demo(page)).toContainText('lower back peels off the pad');

  // checked and published: no draft note
  await expect(demo(page)).not.toContainText('still being checked');
});

test('on Program, an opened exercise starts with its form demo, which goes when it closes', async ({ page }) => {
  await openPage(page, '/program');
  const squat = page.locator('.program-day .exercise-card[data-exercise="legs-a2"]');
  await expect(squat.locator('.fd-player')).toHaveCount(0);
  await squat.locator('.exercise-header').click();
  const player = squat.locator('.fd-player');
  await expect(player).toBeVisible();
  await expect(player.getByRole('radiogroup', { name: 'Show' }).getByRole('radio')).toHaveText(['Right form', 'Knees caving in', 'Heels lifting', 'Back rounding', 'Hips first', 'Half reps']);
  await squat.locator('.exercise-header').click();
  await expect(player).toHaveCount(0);
});
