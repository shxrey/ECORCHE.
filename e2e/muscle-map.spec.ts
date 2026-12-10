import { expect, test, type Page } from '@playwright/test';
import { MAP_LAYERS, MUSCLE_MAP } from '../src/content/muscleMap';
import { goTo, openPage, seed } from './helpers';

/**
 * The muscle map (C9 and U3 in the redesign review): the form demos' lifter
 * from the front and the back, on Program's exercise cards (the muscles each
 * works) and on Week (each muscle as bright as the share of its sets done).
 */

// the chest's own outline, not its bloom
const chestOnWeek = (page: Page) => page.locator('.week-map svg').first().locator('path.wf-m.fd-t-chest').first();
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

/** Program's maps' shared figure, as the page has it: anything amiss, and the body's fill on the first map. */
const sharedFigure = (page: Page) =>
  page.evaluate(() => {
    const uses = [...document.querySelectorAll<SVGUseElement>('.card-map use')];
    const shown = uses.filter((u) => u.closest('.card-map')!.getClientRects().length > 0);
    const shapes = [...document.querySelectorAll('.mm-figures path')];
    return {
      uses: uses.length,
      // each <use> points at one shape, in a shared figure
      broken: uses.map((u) => u.getAttribute('href')!).filter((h) => document.querySelectorAll(`[id="${h.slice(1)}"]`).length !== 1 || !document.getElementById(h.slice(1))!.closest('.mm-figures')),
      // the copies are drawn: each shown <use> has its shape's size
      empty: shown.filter((u) => !(u.getBBox().width > 0 && u.getBBox().height > 0)).length,
      // the shapes carry no styling of their own, so the copies take each <use>'s colours
      styled: shapes.filter((p) => p.hasAttribute('class') || p.hasAttribute('style')).length,
      fill: getComputedStyle(shown.find((u) => u.classList.contains('mm-b'))!).fill,
    };
  });

test("Program's cards share one drawing of the figure, in either theme and after moving away and back", async ({ page, request }) => {
  // the figure is in Program's HTML once, not once a card
  const html = await (await request.get('/program')).text();
  for (const side of ['front', 'back'] as const)
    for (const layer of MAP_LAYERS) {
      const d = MUSCLE_MAP[side].layers[layer];
      if (d) expect(html.split(`d="${d}"`).length - 1, `${side} ${layer}`).toBe(1);
    }

  await openPage(page, '/program');
  const cards = await page.locator('.card-map').count();
  const dark = await sharedFigure(page);
  expect(dark).toMatchObject({ uses: cards * 6, broken: [], empty: 0, styled: 0 }); // 2 sides × outline, parts, hair
  expect(dark.fill).not.toMatch(/^(none|rgb\(0, 0, 0\))$/); // the class's colour, not SVG's default black

  // the phone switches to light mode: the shared figure follows
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  // a frame later with "reduce motion" on (base.css gives every change a 0.01 ms transition)
  await expect.poll(async () => (await sharedFigure(page)).fill).not.toBe(dark.fill);
  const light = await sharedFigure(page);
  expect(light).toMatchObject({ broken: [], empty: 0 });

  // Next.js keeps the page the lifter left in the document, hidden: coming back, every map still finds its own figure
  await goTo(page, 'Week');
  await expect(page.locator('.week-map')).toBeVisible();
  await goTo(page, 'Program');
  await expect(page.locator('.card-map').first()).toBeVisible();
  expect(await sharedFigure(page)).toMatchObject({ broken: [], empty: 0, styled: 0, fill: light.fill });
});

test("Week's figure lights a muscle as its sets get done", async ({ page }) => {
  await openPage(page, '/week');
  await expect(page.locator('.week-map')).toBeVisible();
  const untouched = await opacity(page);
  expect(untouched).toBeGreaterThan(0.1); // the whole body reads, even untrained
  expect(untouched).toBeLessThan(0.3);
  await expect(page.locator('.week-map .wf-glow')).toHaveCount(0);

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
  await expect(fresh.locator('.week-map .wf-glow.fd-t-chest').first()).toBeAttached(); // it glows
  await expect(fresh.locator('.week-map .wf-surge')).toHaveCount(0); // 9 sets: not yet the growth zone
});

test("Week: pointing at a muscle picks it on the body and in the list, and its detail links to Train", async ({ page }) => {
  await seed(page, { doneMap: { 'push-a1-set1': true, 'push-a1-set2': true } });
  await openPage(page, '/week');
  const figure = page.locator('.week-figure');
  const chestRow = page.locator('[data-muscle="Chest"]');

  // a row: the muscle lights on the body and its detail shows
  await chestRow.locator('button').hover();
  await expect(figure).toHaveAttribute('data-active', 'Chest');
  await expect(chestRow).toHaveClass(/\bon\b/);
  await expect(figure.locator('path.wf-m.on.fd-t-chest').first()).toBeAttached();
  await expect(figure.locator('.wf-pulse').first()).toBeAttached();
  const detail = page.locator('.muscle-detail');
  await expect(detail.locator('h3')).toHaveText('Chest');
  await expect(detail.locator('.muscle-detail-sets strong')).toHaveText('2');
  await expect(detail.locator('.muscle-detail-sets')).toContainText('/ 18 sets');
  await expect(detail).toContainText("Program's weekly target");
  await expect(detail.locator('.muscle-detail-lifts a').first()).toHaveAttribute('href', '/train#push-a1');

  // the body: pointing at a muscle there picks its row
  const quads = figure.locator('svg path.wf-m[data-group="Quads"]').first();
  await quads.scrollIntoViewIfNeeded();
  const box = (await quads.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5); // one leg (the middle is the gap between them)
  await expect(figure).toHaveAttribute('data-active', 'Quads');
  await expect(page.locator('[data-muscle="Quads"]')).toHaveClass(/\bon\b/);
  // the bare body between muscles (here the head) picks nothing
  const front = (await figure.locator('svg').first().boundingBox())!;
  await page.mouse.move(front.x + front.width / 2, front.y + front.height * 0.04);
  await expect(figure).not.toHaveAttribute('data-active', /./);

  // a click keeps it after the pointer leaves; × closes it
  await chestRow.locator('button').click();
  await page.mouse.move(1, 1);
  await expect(chestRow.locator('button')).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.locator('h3')).toHaveText('Chest');
  await detail.getByRole('button', { name: 'Close Chest' }).click();
  await expect(figure).not.toHaveAttribute('data-active', /./);

  // an exercise in the detail opens on Train
  await chestRow.locator('button').click();
  await page.mouse.move(1, 1);
  await page.locator('.muscle-detail-lifts a[href="/train#push-a1"]').click();
  await expect(page).toHaveURL(/\/train#pushA$/);
  await expect(page.locator('#pushA [data-exercise="push-a1"] .expand-icon')).toHaveAttribute('aria-expanded', 'true');
});

// Push A's chest work: 9 of the week's 18 chest sets
const chestDone: Record<string, boolean> = {};
for (const [key, sets] of [
  ['push-a1', 3],
  ['push-a2', 1],
  ['push-a3', 3],
  ['push-a4', 2],
] as const)
  for (let i = 1; i <= sets; i++) chestDone[`${key}-set${i}`] = true;

/** A point on one of the figure's front thighs (the middle of the Quads outline is the gap between the legs). */
async function onQuads(page: Page) {
  const box = (await page.locator('.week-figure svg path.wf-m[data-group="Quads"]').first().boundingBox())!;
  return { x: box.x + box.width * 0.2, y: box.y + box.height * 0.5 };
}

for (const colorScheme of ['dark', 'light'] as const) {
  test.describe(`Week's muscle detail (${colorScheme} mode)`, () => {
    test.use({ colorScheme });

    test('a pinned muscle shows its whole detail, with no scroll box of its own', async ({ page }) => {
      await seed(page, { doneMap: chestDone });
      await openPage(page, '/week');
      const figure = page.locator('.week-figure');
      const side = page.locator('.muscle-week-side');
      await page.locator('[data-muscle="Chest"] button').click();
      await page.mouse.move(1, 1);
      const lifts = page.locator('.muscle-detail-lifts a');
      expect(await lifts.count()).toBeGreaterThan(5);

      // nothing between the lifts and the page scrolls on its own
      const scrollers = await lifts.last().evaluate((el) => {
        const found: string[] = [];
        for (let e = el.parentElement; e && !e.classList.contains('muscle-week-layout'); e = e.parentElement) {
          if (/auto|scroll|hidden/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1) found.push(e.className);
        }
        return found;
      });
      expect(scrollers).toEqual([]);
      // the figure gets smaller to make room
      await expect.poll(() => figure.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(230);

      // the page scrolls the column along: down to the last lift…
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(lifts.last()).toBeInViewport({ ratio: 1 });
      // …and back up, its top coming back straight away rather than staying stuck above the window
      const low = (await side.boundingBox())!.y;
      await page.evaluate(() => window.scrollBy(0, -300));
      await expect.poll(async () => (await side.boundingBox())!.y - low).toBeGreaterThan(250);
    });

    test('a pinned muscle stays pinned while the pointer moves over others, which only peek', async ({ page }) => {
      await seed(page, { doneMap: chestDone });
      await openPage(page, '/week');
      const figure = page.locator('.week-figure');
      const detail = page.locator('.muscle-detail h3');
      const chestRow = page.locator('[data-muscle="Chest"]');
      const quadsRow = page.locator('[data-muscle="Quads"]');
      await chestRow.locator('button').click();
      await expect(detail).toHaveText('Chest');

      // another row: the detail stays, the row and the body only outline it
      await quadsRow.locator('button').hover();
      await expect(quadsRow).toHaveClass(/\bpeek\b/);
      await expect(figure.locator('path.wf-m.peek[data-group="Quads"]').first()).toBeAttached();
      await expect(figure).toHaveAttribute('data-active', 'Chest');
      await expect(detail).toHaveText('Chest');
      await expect(chestRow.locator('button')).toHaveAttribute('aria-pressed', 'true');

      // the same on the body itself
      await figure.scrollIntoViewIfNeeded();
      const quads = await onQuads(page);
      await page.mouse.move(quads.x, quads.y);
      await expect(figure.locator('path.wf-m.peek[data-group="Quads"]').first()).toBeAttached();
      await expect(figure).toHaveAttribute('data-active', 'Chest');
      await expect(detail).toHaveText('Chest');

      // pointing away ends the peek
      await page.mouse.move(1, 1);
      await expect(figure.locator('path.wf-m.peek')).toHaveCount(0);
      await expect(page.locator('.muscle-week-row.peek')).toHaveCount(0);

      // a click moves the pin; Esc lets it go
      await page.mouse.click(quads.x, quads.y);
      await page.mouse.move(1, 1);
      await expect(figure).toHaveAttribute('data-active', 'Quads');
      await expect(detail).toHaveText(/^Quads /); // "Quads (incl. Rectus Femoris)"
      await page.keyboard.press('Escape');
      await expect(figure).not.toHaveAttribute('data-active', /./);
    });

    test('on a phone, the "?" button covers none of the numbers', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await seed(page, { doneMap: chestDone });
      await openPage(page, '/week');
      const fab = page.locator('#standardsFab');
      await expect(fab).toBeInViewport();
      // the page scrolled 50px at a time, top to bottom; a heading's text, not its full-width box
      const covered = await page.evaluate(async () => {
        const button = document.getElementById('standardsFab')!;
        const text = document.createRange();
        const found: string[] = [];
        for (let y = 0; y <= document.documentElement.scrollHeight; y += 50) {
          window.scrollTo(0, y);
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const f = button.getBoundingClientRect();
          for (const el of document.querySelectorAll('.app-main h1, .muscle-week-count, .muscle-detail-sets, .muscle-detail-lifts a')) {
            text.selectNodeContents(el);
            const r = text.getBoundingClientRect();
            if (r.width && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top) found.push(`${y}px: ${el.textContent}`);
          }
        }
        return found;
      });
      expect(covered).toEqual([]);
    });
  });
}
