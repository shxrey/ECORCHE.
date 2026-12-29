import { expect, test, type Page } from '@playwright/test';
import { card, expand, openPage } from './helpers';

/**
 * The live 3D stage (src/lib/formDemo/three/) that some lifts' form demos
 * play on: its overlay's buttons, its angles, its mistakes, what it loads and
 * when, and the flat drawing in its place where there's no WebGL.
 */

const player = (page: Page) => page.locator('dialog.science-panel .fd-player');

/** The test machines draw WebGL in software, which the player turns down (the flat drawing is smoother there): here, let it through. */
async function allowSoftwareGL(page: Page) {
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: object) {
      const gl = own.call(this, kind, kind === 'webgl2' ? { ...o, failIfMajorPerformanceCaveat: false } : o);
      if (kind === 'webgl2') ((window as unknown as { __gl: unknown[] }).__gl ??= []).push(gl);
      return gl;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
}

async function openSquat(page: Page) {
  await openPage(page, '/train#legsA');
  await expand(page, 'legs-a2');
  await card(page, 'legs-a2').getByRole('button', { name: 'Form & science' }).click();
  await expect(player(page)).toBeVisible();
}

test('the back squat plays in 3D: steps on the body, set angles, mistakes ringed, and all of it gone on closing', async ({ page }) => {
  test.slow(); // drawn in software here
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // (the visit counter's script is served by Vercel, so it's missing here)
  page.on('console', (m) => m.type() === 'error' && !`${m.text()} ${m.location().url}`.includes('/_vercel/') && errors.push(m.text()));
  await allowSoftwareGL(page);
  await openSquat(page);
  const stage = player(page).locator('.fd3-stage');
  await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(player(page).locator('.fd-view')).toHaveCount(0);

  // the joint angles, over the picture as text
  await expect(stage.locator('.fd3-angle').first()).toContainText('53° → 169°');

  // a step's badge on the body does what its row in the list does
  await stage.getByRole('button', { name: 'Step 1: Set up' }).click();
  await expect(player(page).getByRole('button', { name: /^1\s*Set up/ })).toHaveAttribute('aria-current', 'step');
  await expect(player(page).locator('.fd-phase-name')).toHaveText('Stand');
  await expect(stage.locator('.fd3-angle').first()).toContainText('169°');

  // the timeline's marker runs under the phases' names, never through them
  const marker = player(page).locator('.fd-tl-head');
  const names = player(page).locator('.fd-tl-segs');
  const foot = async (l: typeof names) => ((b) => b!.y + b!.height)(await l.boundingBox());
  expect((await marker.boundingBox())!.y).toBeGreaterThanOrEqual(await foot(names));

  // the set angles, and turning by hand
  const side = player(page).getByRole('button', { name: 'Side', exact: true });
  await side.click();
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  await stage.focus();
  await page.keyboard.press('ArrowRight');
  await expect(side).toHaveAttribute('aria-pressed', 'false');

  // a mistake: named on the picture, its joints ringed, the steps put away
  await player(page).getByRole('radio', { name: 'Heels lifting' }).click();
  await stage.scrollIntoViewIfNeeded(); // it draws only while it's on the screen
  await expect(stage.locator('.fd3-callout')).toContainText('Heels lifting');
  await expect(stage.locator('.fd3-badge').first()).toBeHidden();
  await expect(player(page).locator('.fd-status')).toHaveText('Mistake shown · see-through = right form');

  // knees caving in: two rings, side by side
  await player(page).getByRole('radio', { name: 'Knees caving in' }).click();
  await player(page).getByRole('slider', { name: 'Position in the rep' }).fill('820');
  await player(page).getByRole('button', { name: 'Front', exact: true }).click();
  await stage.scrollIntoViewIfNeeded();
  const rings = stage.locator('.fd3-ring:visible .fd3-ring-line');
  await expect(rings).toHaveCount(2);
  await expect
    .poll(async () => {
      const [a, b] = await rings.evaluateAll((all) => all.map((c) => ['cx', 'cy', 'r'].map((k) => Number(c.getAttribute(k)))));
      // (as it turns, the far knee's ring hides behind the body for a moment)
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2] : -1;
    })
    .toBeGreaterThan(0);

  // Play runs it, and closing the panel hands the graphics card back
  await player(page).getByRole('button', { name: 'Play' }).click();
  await expect(player(page).locator('.fd-phase-name')).toHaveText('Lower');
  await page.keyboard.press('Escape');
  await expect(player(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gl: WebGL2RenderingContext[] }).__gl.every((gl) => !gl || gl.isContextLost()))).toBe(true);
  expect(errors).toEqual([]);
});

test('a lift with one handle on a cable plays in 3D, and rings its mistake', async ({ page }) => {
  test.slow(); // drawn in software here
  await allowSoftwareGL(page);
  await openPage(page, '/train#pullA');
  await expand(page, 'pull-a7');
  await card(page, 'pull-a7').getByRole('button', { name: 'Form & science' }).click();
  const stage = player(page).locator('.fd3-stage');
  await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(stage.locator('.fd3-angle').first()).toContainText('178° → 49°');
  await player(page).getByRole('radio', { name: 'No stretch' }).click();
  await expect(stage.locator('.fd3-angle').first()).toContainText('Elbow');
  await expect(player(page).locator('.fd-status')).toHaveText('Mistake shown · see-through = right form');
});

test('without WebGL the flat drawing plays instead', async ({ page }) => {
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, o?: object) {
      return kind.startsWith('webgl') ? null : own.call(this, kind, o);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await openSquat(page);
  await expect(player(page).getByRole('img')).toHaveCount(2);
  await expect(player(page).locator('.fd-view path').first()).toBeAttached();
  await expect(player(page).locator('.fd3')).toHaveCount(0);
  await player(page).getByRole('radio', { name: 'Heels lifting' }).click();
  await expect(player(page).locator('.fd-ghost').first()).toBeAttached();
  await expect(player(page).locator('.fd-status')).toHaveText('Mistake shown · dashed = right form');
});

/** How many of the site's own files loaded so far have something in them. */
const loadedWith = (page: Page, what: string) =>
  page.evaluate(async (mark) => {
    const files = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\/_next\/static\/.*\.(js|css)/.test(n));
    const held = await Promise.all([...new Set(files)].map(async (f) => (await (await fetch(f)).text()).includes(mark)));
    return held.filter(Boolean).length;
  }, what);

test('the 3D code loads only when a 3D demo opens, and then only its own group of lifts', async ({ page }) => {
  test.slow(); // drawn in software here
  await allowSoftwareGL(page);
  await openPage(page, '/train#legsA');
  await expand(page, 'legs-a2');
  expect(await loadedWith(page, 'fd3-')).toBe(0);
  await card(page, 'legs-a2').getByRole('button', { name: 'Form & science' }).click();
  await expect(player(page).locator('.fd3-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  expect(await loadedWith(page, 'fd3-')).toBeGreaterThan(0);
  // the squat has no pads: only the bench's and the pulldown's files build one
  expect(await loadedWith(page, '.padAt(')).toBe(0);

  await page.goto('about:blank'); // (or it's only a move to another day)
  await openPage(page, '/train#pushA');
  await expand(page, 'push-a2');
  await card(page, 'push-a2').getByRole('button', { name: 'Form & science' }).click();
  await expect(player(page).locator('.fd3-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  expect(await loadedWith(page, '.padAt(')).toBe(1);
});
