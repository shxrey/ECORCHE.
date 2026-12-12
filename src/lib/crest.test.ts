/** The logo's crest and Flame accent (npm run test:unit): the copies outside crest.ts stay in step with it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { ACUTE, BRAND_FLAME, CREST_FLAME, CREST_H, CREST_INK, CREST_W } from './crest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** Each shard as a list of [x, y] corners. */
const shards = (d: string) =>
  d
    .split('Z')
    .filter(Boolean)
    .map((s) =>
      s
        .replace(/^M/, '')
        .split('L')
        .map((p) => p.trim().split(/\s+/).map(Number) as [number, number]),
    );

describe('crest', () => {
  test('fits its 100 × 88 grid', () => {
    for (const [x, y] of shards(CREST_INK + CREST_FLAME).flat()) {
      assert.ok(x >= 0 && x <= CREST_W && y >= 0 && y <= CREST_H, `${x},${y} is outside the grid`);
    }
  });

  test('the ink shards mirror each other around the middle, apart from the cut-out Flame blade', () => {
    // Every corner on the right has a twin on the left, except the left wing's inner prong (2 corners),
    // which on the right is the Flame blade instead.
    const corners = shards(CREST_INK).flat();
    const key = ([x, y]: [number, number]) => `${x.toFixed(2)},${y.toFixed(2)}`;
    const all = new Set(corners.map(key));
    const unmatched = corners.filter(([x, y]) => x > 50 && !all.has(key([100 - x, y])));
    assert.equal(unmatched.length, 0, `right-side corners without a left twin: ${unmatched.map(key).join(' ')}`);
    assert.equal(corners.filter(([x]) => x < 50).length - corners.filter(([x]) => x > 50).length, 2);
  });

  test('the static tab icon (src/app/icon2.svg) draws the same paths', () => {
    const svg = read('../app/icon2.svg');
    assert.ok(svg.includes(`d="${CREST_INK}"`), 'icon2.svg: ink paths differ from CREST_INK');
    assert.ok(svg.includes(`d="${CREST_FLAME}"`), 'icon2.svg: Flame path differs from CREST_FLAME');
    assert.ok(svg.includes(`fill="${BRAND_FLAME}"`));
  });
});

describe('Flame accent', () => {
  test("overrides.css draws it with the measured numbers of Anton's acute", () => {
    const css = read('../styles/overrides.css');
    const rule = css.match(/\.brand-e::after\s*\{([^}]*)\}/)?.[1] ?? '';
    const num = (prop: string) => Number(rule.match(new RegExp(`(?:^|[\\s;])${prop}:\\s*([\\d.]+)em`))?.[1]);
    assert.equal(num('left'), ACUTE.left);
    assert.equal(num('top'), ACUTE.top);
    assert.equal(num('width'), ACUTE.width);
    assert.equal(num('height'), ACUTE.height);
    const pct = ACUTE.polygon.map(([x, y]) => `${+(x * 100).toFixed(1)}% ${+(y * 100).toFixed(1)}%`.replace(/\b0% /g, '0 ').replace(/ 0%$/, ' 0'));
    assert.ok(rule.includes(`clip-path: polygon(${pct.join(', ')})`), `expected clip-path: polygon(${pct.join(', ')})`);
  });
});
