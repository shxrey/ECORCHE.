import { expect, test, type Page } from '@playwright/test';
import { card, expand, goTo, openPage, withoutWebGL } from './helpers';

/**
 * The live 3D stage (src/lib/formDemo/three/) that some lifts' form demos
 * play on: its overlay's buttons, its angles, its mistakes, what it loads and
 * when, and the flat drawing in its place where there's no WebGL.
 */

const player = (page: Page) => page.locator('dialog.science-panel .fd-player');

/** The test machines draw WebGL in software, which the player turns down (the flat drawing is smoother there): here, let it through. */
async function allowSoftwareGL(page: Page, { drawing = true } = {}) {
  // (a test that isn't about the picture goes several times faster without one)
  if (!drawing)
    await page.addInitScript(() => {
      WebGL2RenderingContext.prototype.drawElements = () => {};
      WebGL2RenderingContext.prototype.drawArrays = () => {};
    });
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
  // (its code loads now, beside other tests drawing 3D in software)
  await expect(player(page)).toBeVisible({ timeout: 20_000 });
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

  // the line over the middle of the foot has its name under it
  await expect(stage.locator('.fd3-plumb-t')).toBeVisible();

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
  // (no line over the middle of the foot here, so its name isn't left in the picture's corner)
  await expect(stage.locator('.fd3-plumb-t')).toBeHidden();
  await player(page).getByRole('radio', { name: 'No stretch' }).click();
  await expect(stage.locator('.fd3-angle').first()).toContainText('Elbow');
  await expect(player(page).locator('.fd-status')).toHaveText('Mistake shown · see-through = right form');
});

test('without WebGL the flat drawing plays instead', async ({ page }) => {
  await withoutWebGL(page);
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

/** The WebGL contexts the page made that it hasn't given back. */
const contextsHeld = (page: Page) => page.evaluate(() => ((window as unknown as { __gl?: (WebGL2RenderingContext | null)[] }).__gl ?? []).filter((gl) => gl && !gl.isContextLost()).length);

for (const [when, least] of [
  ['while it’s being set up', 0],
  ['on its first picture', 20_000], // (only the lifter's skin has this many corners)
] as const)
  test(`3D that fails ${when} gives way to the flat drawing, and hands the graphics card back`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await allowSoftwareGL(page, { drawing: false });
    await page.addInitScript((from) => {
      WebGL2RenderingContext.prototype.drawElements = (_, corners) => {
        if (corners >= from) throw new Error('the driver gave up');
      };
    }, least);
    await openSquat(page);
    await expect(player(page).locator('.fd-view path').first()).toBeAttached({ timeout: 30_000 });
    await expect(player(page).locator('.fd3')).toHaveCount(0);
    await expect.poll(() => contextsHeld(page)).toBe(0);
    expect(errors).toEqual([]);
  });

test('when the graphics card drops the 3D, the flat drawing takes over for good, showing the same mistake', async ({ page }) => {
  test.slow(); // its shaders are built in software here
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const kept: Event[] = ((window as unknown as { __lost: Event[] }).__lost = []);
    window.addEventListener('webglcontextlost', (e) => kept.push(e), true);
  });
  await allowSoftwareGL(page, { drawing: false });
  await openSquat(page);
  await expect(player(page).locator('.fd3-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await player(page).getByRole('radio', { name: 'Heels lifting' }).click();
  await page.evaluate(() => (window as unknown as { __gl: WebGL2RenderingContext[] }).__gl[0].getExtension('WEBGL_lose_context')!.loseContext());

  await expect(player(page).locator('.fd-view')).toHaveCount(2);
  await expect(player(page).locator('.fd-ghost').first()).toBeAttached();
  await expect(player(page).locator('.fd3, canvas')).toHaveCount(0);
  await expect(player(page).locator('.fd-status')).toHaveText('Mistake shown · dashed = right form');
  // nothing would draw on it again, so the browser isn't asked to bring it back
  expect(await page.evaluate(() => (window as unknown as { __lost: Event[] }).__lost.map((e) => e.defaultPrevented))).toEqual([false]);
  expect(errors).toEqual([]);
});

test('playing stops while the whole demo is scrolled off the screen, and goes on from there', async ({ page }) => {
  await withoutWebGL(page);
  await openSquat(page);
  const box = page.locator('.science-panel-box');
  const at = player(page).getByRole('slider', { name: 'Position in the rep' });
  await page.setViewportSize({ width: 900, height: 420 });
  await player(page).getByRole('button', { name: 'Play' }).click();
  const start = await at.inputValue();
  await expect(at).not.toHaveValue(start);
  await box.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
  await expect(player(page)).not.toBeInViewport();
  await page.waitForTimeout(200);
  const left = await at.inputValue();
  await page.waitForTimeout(700);
  expect(await at.inputValue()).toBe(left);
  await box.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(at).not.toHaveValue(left);
});

test('coming back to a page with a 3D demo open, its angle buttons say what the picture shows', async ({ page }) => {
  test.slow(); // its shaders are built in software here
  await allowSoftwareGL(page, { drawing: false });
  await openPage(page, '/program');
  const squat = page.locator('.program-day .exercise-card[data-exercise="legs-a2"]');
  await squat.locator('.exercise-header').click();
  const stage = squat.locator('.fd3-stage');
  await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const side = squat.getByRole('button', { name: 'Side', exact: true });
  await side.click();
  await expect(side).toHaveAttribute('aria-pressed', 'true');
  await goTo(page, 'Week');
  await expect.poll(() => contextsHeld(page)).toBe(0);
  await goTo(page, 'Program');
  await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  // it opens on its own angle again
  await expect(side).toHaveAttribute('aria-pressed', 'false');
});

test.describe('with a finger, on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test.skip(({ browserName }) => browserName !== 'chromium', 'only Chromium takes real touches from a test');
  test.slow(); // its shaders are built in software here

  /** One finger through these points, as the screen would send it: the browser scrolls with it, or doesn't. */
  async function finger(page: Page, points: [number, number][]) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: [number, number]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 1 }] : [] });
    await send('touchStart', points[0]);
    for (const [i, [x, y]] of points.slice(1).entries())
      for (let k = 1; k <= 8; k++) {
        const [a, b] = points[i];
        await send('touchMove', [a + ((x - a) * k) / 8, b + ((y - b) * k) / 8]);
        await page.waitForTimeout(16);
      }
    await send('touchEnd');
    await cdp.detach();
  }

  async function openOnPhone(page: Page) {
    await allowSoftwareGL(page, { drawing: false });
    await openSquat(page);
    const stage = player(page).locator('.fd3-stage');
    await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const middle = async () => ((b) => [b!.x + b!.width / 2, b!.y + b!.height / 2] as [number, number])(await stage.boundingBox());
    const scrolled = () => page.locator('.science-panel-box').evaluate((el) => el.scrollTop);
    return { stage, middle, scrolled };
  }

  /** An unsteady swipe up from there scrolls the panel, and the stage hasn't kept hold of the finger. */
  async function swipesPast(page: Page, { stage, middle, scrolled }: Awaited<ReturnType<typeof openOnPhone>>) {
    const [x, y] = await middle();
    const before = await scrolled();
    // (it lets go by itself after a while, so what counts is whether it ever took hold)
    const grabs = await stage.evaluateHandle((el) => {
      const seen: string[] = [];
      new MutationObserver(() => seen.push((el as HTMLElement).style.touchAction)).observe(el, { attributes: true, attributeFilter: ['style'] });
      return seen;
    });
    await finger(page, [[x, y], [x + 5, y - 20], [x - 2, y - 70], [x + 4, y - 130]]);
    await expect.poll(scrolled).toBeGreaterThan(before + 60);
    expect(await grabs.jsonValue()).toEqual([]);
    await expect(stage).toHaveCSS('touch-action', 'pan-y');
  }

  test('swiping past the 3D view scrolls the panel, swipe after swipe', async ({ page }) => {
    const on = await openOnPhone(page);
    await swipesPast(page, on);
    await on.stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await swipesPast(page, on);
  });

  test('tapping a step’s badge leaves the panel its scroll; a sideways drag turns the lifter', async ({ page }) => {
    const on = await openOnPhone(page);
    const badge = on.stage.getByRole('button', { name: 'Step 1: Set up' });
    const b = (await badge.boundingBox())!;
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(badge).toHaveAttribute('aria-current', 'step');
    await on.stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await swipesPast(page, on);

    const side = player(page).getByRole('button', { name: 'Side', exact: true });
    await side.click();
    await expect(side).toHaveAttribute('aria-pressed', 'true');
    await on.stage.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const [x, y] = await on.middle();
    await finger(page, [[x - 60, y], [x + 60, y + 4]]);
    await expect(side).toHaveAttribute('aria-pressed', 'false');
    await expect(on.stage).toHaveAttribute('data-held', 'true');
  });

  test('in Workout Mode, turning the lifter doesn’t also switch the day behind the panel', async ({ page }) => {
    await allowSoftwareGL(page, { drawing: false });
    await openPage(page, '/train#legsA');
    await page.locator('#legsA .progress-kiosk-btn').click();
    await expect(page.locator('body')).toHaveClass(/kiosk-mode/);
    await expand(page, 'legs-a2');
    await card(page, 'legs-a2').getByRole('button', { name: 'Form & science' }).click();
    const stage = player(page).locator('.fd3-stage');
    await expect(stage).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    const b = (await stage.boundingBox())!;
    const y = Math.min(b.y + b.height / 2, 700);
    await finger(page, [[b.x + b.width - 60, y], [b.x + 60, y + 4]]);
    await expect(stage).toHaveAttribute('data-held', 'true');
    await expect(page.locator('#legsA')).toHaveClass(/active/);
    await expect(page).toHaveURL(/#legsA$/);
  });
});
