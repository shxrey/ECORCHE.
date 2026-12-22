import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CATALOG_LIBRARY } from '@/content/catalog';
import { exerciseByKey } from '@/content/program';
import { measure, phaseAt, PROGRAM_TEMPO, progressOf, renderView, repLength, startOf, tempoOf } from '@/lib/formDemo/demo';
import { dist, reach } from '@/lib/formDemo/math';
import { ALL_DEMOS } from './all';
import { BOXES } from './boxes';
import { DEMO_TABLE, demosFor } from './index';

/** The form demos (U2): the joint maths, the rep's timing, and every demo's data. */

describe('the joint maths', () => {
  test('two-bone reach keeps the bone lengths and lands on a reachable target', () => {
    const s = [0, 0, 0] as const;
    const t = [20, 30, 5] as const;
    const { mid, end } = reach(s, t, 30, 32, [0, -1, 1]);
    assert.ok(Math.abs(dist(s, mid) - 30) < 1e-6);
    assert.ok(Math.abs(dist(mid, end) - 32) < 1e-6);
    assert.ok(dist(end, t) < 1e-6);
  });

  test('a target out of reach is approached in a straight line', () => {
    const { mid, end } = reach([0, 0, 0], [100, 0, 0], 30, 32, [0, 1, 0]);
    assert.ok(Math.abs(end[0] - 61.99) < 0.02);
    assert.ok(Math.abs(mid[1]) < 1);
  });
});

describe('the rep', () => {
  test('3-1-X: 3 s down from the top, 1 s still in the stretch, then up', () => {
    assert.equal(repLength(PROGRAM_TEMPO), 5.35);
    assert.equal(progressOf(phaseAt(0, PROGRAM_TEMPO)), 1);
    assert.equal(phaseAt(1.5, PROGRAM_TEMPO).k, 'ecc');
    assert.ok(Math.abs(progressOf(phaseAt(1.5, PROGRAM_TEMPO)) - 0.5) < 1e-9);
    assert.equal(progressOf(phaseAt(startOf(PROGRAM_TEMPO, 'pause') + 0.5, PROGRAM_TEMPO)), 0);
    assert.equal(phaseAt(startOf(PROGRAM_TEMPO, 'conc') + 0.2, PROGRAM_TEMPO).k, 'conc');
    assert.equal(progressOf(phaseAt(startOf(PROGRAM_TEMPO, 'top') + 0.1, PROGRAM_TEMPO)), 1);
    // it loops
    assert.equal(phaseAt(5.35 + 1.5, PROGRAM_TEMPO).k, 'ecc');
  });
});

describe('every demo', () => {
  const linked = new Map<string, string[]>();
  for (const [key, entries] of Object.entries(DEMO_TABLE)) for (const e of entries) linked.set(e.id, [...(linked.get(e.id) ?? []), key]);

  test('goes with real exercises, and every linked demo exists', async () => {
    for (const key of Object.keys(DEMO_TABLE)) assert.ok(exerciseByKey[key] || CATALOG_LIBRARY[key], `${key} is not an exercise in program.ts or the library`);
    const ids = new Set(ALL_DEMOS.map((d) => d.id));
    assert.equal(ids.size, ALL_DEMOS.length, 'two demos share an id');
    for (const id of linked.keys()) assert.ok(ids.has(id), `${id} is linked to an exercise but missing from all.ts`);
    for (const id of ids) assert.ok(linked.has(id), `${id} isn't linked to any exercise in index.ts`);
    for (const entries of Object.values(DEMO_TABLE)) for (const e of entries) assert.equal((await e.load()).id, e.id);
  });

  test('the library’s batches 1 to 4 are published, its other demos are hidden drafts, and a library exercise shows only its own draft or a published demo', () => {
    for (const key of Object.keys(CATALOG_LIBRARY)) {
      for (const e of DEMO_TABLE[key] ?? []) assert.ok(e.id === key || e.checked, `${key} borrows the draft ${e.id}`);
    }
    const own = Object.keys(CATALOG_LIBRARY).filter((key) => DEMO_TABLE[key]?.some((e) => e.id === key));
    const drafts = own.filter((key) => !demosFor(key, false).length);
    // the 50 of batches 1 to 3, the 18 of batch 4, and the 3 the library shares with the program
    assert.ok(own.length - drafts.length >= 71, `${own.length - drafts.length} published library demos`);
    for (const key of drafts) assert.ok(DEMO_TABLE[key].every((e) => !e.checked), `${key} is checked but hidden on the live site`);
  });

  test('every exercise in the program has one', () => {
    const missing = Object.keys(exerciseByKey).filter((k) => !DEMO_TABLE[k]?.length);
    assert.deepEqual(missing, []);
  });

  test('only checked demos show on the live site', () => {
    for (const [key, entries] of Object.entries(DEMO_TABLE)) {
      assert.deepEqual(
        demosFor(key, false).map((e) => e.id),
        entries.filter((e) => e.checked).map((e) => e.id),
      );
      assert.equal(demosFor(key, true).length, entries.length);
    }
  });

  for (const demo of ALL_DEMOS) {
    test(`${demo.id}: words, steps and mistakes are all there`, () => {
      assert.ok(demo.words.ecc && demo.words.conc);
      assert.ok(demo.steps.length >= 2);
      for (const s of demo.steps) assert.ok(s.title && s.text.length > 20, `${s.title}: too short`);
      const ids = demo.mistakes.map((m) => m.id);
      assert.equal(new Set(ids).size, ids.length);
      assert.ok(!ids.includes('right'));
      for (const m of demo.mistakes) assert.ok(m.label && m.looks && m.why && m.fix, `${m.id}: missing words`);
      for (const s of demo.steps) assert.ok(s.at >= 0 && s.at <= repLength(tempoOf(demo, 'right')), `${s.title}: its moment is outside the rep`);
    });

    test(`${demo.id}: hands and feet reach where they're sent, in every mode`, () => {
      for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
        const total = repLength(tempoOf(demo, mode));
        for (let i = 0; i <= 20; i++) {
          const P = renderView(demo, 0, (i / 20) * total, mode, { step: -1, allMarkers: false, still: true }).pose;
          for (const s of ['R', 'L'] as const) {
            assert.ok(P.arms[s].miss < 0.6, `${mode} at ${((i / 20) * total).toFixed(2)} s: the ${s} hand misses by ${P.arms[s].miss.toFixed(1)} cm`);
            assert.ok(P.legs[s].miss < 0.6, `${mode} at ${((i / 20) * total).toFixed(2)} s: the ${s} foot misses by ${P.legs[s].miss.toFixed(1)} cm`);
          }
        }
      }
    });

    test(`${demo.id}: its stored view boxes still fit the whole rep`, () => {
      const want = measure(demo);
      const got = BOXES[demo.id];
      assert.ok(got, 'no boxes: run npx tsx scripts/form-demo-boxes.ts');
      assert.equal(got.length, demo.views.length);
      got.forEach((b, i) => {
        const w = want[i];
        const fits = b[0] <= w[0] + 1 && b[1] <= w[1] + 1 && b[0] + b[2] >= w[0] + w[2] - 1 && b[1] + b[3] >= w[1] + w[3] - 1;
        const snug = w[0] - b[0] < 10 && w[1] - b[1] < 10 && b[0] + b[2] - (w[0] + w[2]) < 10 && b[1] + b[3] - (w[1] + w[3]) < 10;
        assert.ok(fits && snug, `${demo.views[i].id}: the boxes have drifted: run npx tsx scripts/form-demo-boxes.ts`);
      });
    });
  }
});
