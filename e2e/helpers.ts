import { expect, type Page } from '@playwright/test';

type LogEntry = { w?: string; r?: string; rir?: string; pr?: boolean };

/**
 * An app page has booted: the frame's training store is up (TrainingRuntime),
 * and so is the page inside the frame. The frame can be live a moment
 * before the page is (the page's script arrives separately), so on Train and
 * Week this also waits for "Week N of 6", which is drawn only once the page
 * is live (with the saved ticks, and its buttons working).
 */
export async function appReady(page: Page) {
  await page.waitForFunction(
    () => '__training' in window && [...document.querySelectorAll('#mesocycleBanner, #weekBanner')].every((banner) => banner.textContent !== ''),
  );
}

/**
 * The long page has booted: it writes the shown day into the address once
 * it's live, and its tracker (on the same training store as the app pages)
 * has drawn "Week N of 6".
 */
export async function homeReady(page: Page) {
  await expect(page).toHaveURL(/#(push|pull|legs)[AB]$/);
  await appReady(page);
}

export interface Seed {
  doneMap?: Record<string, boolean>;
  logMap?: Record<string, Record<string, Record<string, LogEntry>>>;
  notesMap?: Record<string, Record<string, string>>;
  sessionsMap?: Record<string, number>;
  /** Other localStorage keys (preferences), stored as given. */
  extra?: Record<string, string>;
}

/** A local-date key ("YYYY-MM-DD") `days` from today, the way the app makes them. */
export function dateKey(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Puts saved progress in place before the first load, like a returning lifter's phone. */
export async function seed(page: Page, s: Seed) {
  await page.addInitScript((s: Seed) => {
    // First load only: after that, reloads must see what the app itself saved.
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.setItem('hb_state_v1', JSON.stringify({
      doneMap: s.doneMap ?? {}, logMap: s.logMap ?? {}, notesMap: s.notesMap ?? {}, sessionsMap: s.sessionsMap ?? {},
    }));
    localStorage.setItem('hb_schemaVersion_v1', '3');
    for (const [k, v] of Object.entries(s.extra ?? {})) localStorage.setItem(k, v);
  }, s);
}

/** Opens Train (on a day) and waits for it to finish booting. */
export async function openApp(page: Page, hash = '#legsA') {
  await openPage(page, '/train' + hash);
}

/** Opens any app page (/week, /you…) and waits for it to finish booting. */
export async function openPage(page: Page, path: string) {
  await page.goto(path);
  await appReady(page);
}

/** Opens the long page (the whole original site: tracker, workout and all), the front door for visitors who aren't signed in. */
export async function openHome(page: Page, hash = '') {
  await page.goto('/' + hash);
  await homeReady(page);
}

export async function reload(page: Page) {
  await page.reload();
  await appReady(page);
}

/**
 * Moves to another app page through the menu, the way a lifter does: a
 * client-side move, so the frame (timers, Workout Mode) stays put.
 */
export async function goTo(page: Page, label: 'Train' | 'Week' | 'Program' | 'Learn' | 'You') {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${label.toLowerCase()}(#.*)?$`));
}

export const card = (page: Page, ex: string) => page.locator(`.exercise-card[data-exercise="${ex}"]`);
export const dot = (page: Page, ex: string, set: number) => card(page, ex).locator(`.set-dot[data-set-idx="${set}"]`);
export const row = (page: Page, ex: string, set: number) => card(page, ex).locator('.set-log-row').nth(set - 1);
export const weightBox = (page: Page, ex: string, set: number) => row(page, ex, set).locator('.log-weight');
export const repsBox = (page: Page, ex: string, set: number) => row(page, ex, set).locator('.log-reps');
/** Train's ✓ at the end of a set's row: saves the row and ticks the set in one tap. */
export const tickButton = (page: Page, ex: string, set: number) => row(page, ex, set).locator('.set-log-tick');

/**
 * Ticks a set on Train with nothing typed in its boxes: the first tap only
 * puts the cursor in its weight box (so a blank set isn't saved by mistake),
 * the second ticks it without numbers. On the long page one tap ticks it.
 */
export async function tickWithoutNumbers(page: Page, ex: string, set: number) {
  await dot(page, ex, set).click();
  await expect(weightBox(page, ex, set)).toBeFocused();
  await expect(dot(page, ex, set)).toHaveAttribute('aria-pressed', 'false');
  await dot(page, ex, set).click();
  await expect(dot(page, ex, set)).toHaveClass(/done/);
}

/** Opens an exercise card (clicking its title side, away from the set buttons). Its chevron is the button that says whether it's open. */
export async function expand(page: Page, ex: string) {
  const toggle = card(page, ex).locator('.expand-icon');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await card(page, ex).locator('.exercise-header').click({ position: { x: 24, y: 24 } });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}

/** Types into a box and leaves it, which is when the app saves. */
export async function enter(page: Page, box: ReturnType<typeof weightBox>, value: string) {
  await box.fill(value);
  await box.press('Tab');
}

/** What the app has saved, after skipping its half-second save delay. */
export async function saved(page: Page) {
  return page.evaluate(() => {
    (window as unknown as { __training: { flush(): void } }).__training.flush();
    return JSON.parse(localStorage.getItem('hb_state_v1') || '{}');
  });
}

/** Clicks Confirm in the app's "Are you sure?" dialog. */
export async function confirmDialog(page: Page) {
  const dialog = page.locator('#confirmModalOverlay');
  await expect(dialog).toHaveClass(/open/);
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).not.toHaveClass(/open/);
}

/** A browser that can't draw 3D: every form demo then plays as its flat drawing. Call it before the page opens. */
export async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: object) {
      return kind.startsWith('webgl') ? null : own.call(this, kind, o);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
}
