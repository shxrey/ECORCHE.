import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Pose } from '@/lib/formDemo/body';
import { phaseAt, progressOf, repLength, tempoOf, type Demo, type PhaseKind } from '@/lib/formDemo/demo';
import { angleAt, dist, type V3 } from '@/lib/formDemo/math';
import { ALL_DEMOS } from './all';

/**
 * What the flat drawings got wrong once (docs/flat-demo-bugs.md) and must not
 * again: every demo as it's drawn, through the whole rep, in the right form
 * and in each mistake.
 */

const SIDES = ['R', 'L'] as const;
const FPS = 60;
interface Frame {
  P: Pose;
  p: number;
  k: PhaseKind;
  /** seconds into the rep */
  t: number;
}

const modes = (d: Demo) => ['right', ...d.mistakes.map((m) => m.id)];
const seen = new Map<string, Frame[]>();
/** One rep as drawn, and the first three frames of the next. */
function rep(d: Demo, mode: string): Frame[] {
  const key = `${d.id}|${mode}`;
  const had = seen.get(key);
  if (had) return had;
  const tempo = tempoOf(d, mode);
  const long = repLength(tempo);
  const frames = Array.from({ length: Math.round(long * FPS) + 4 }, (_, i) => {
    const t = (i / FPS) % long;
    const phase = phaseAt(t, tempo);
    const p = progressOf(phase);
    return { P: (d.drawn ?? d.pose)(p, mode, phase.k), p, k: phase.k, t };
  });
  seen.set(key, frames);
  return frames;
}
const demo = (id: string): Demo => {
  const d = ALL_DEMOS.find((x) => x.id === id);
  assert.ok(d, `no demo ${id}`);
  return d;
};
/** Every mode of these demos (all of them unless named), with its frames. */
function each(check: (d: Demo, mode: string, frames: Frame[], at: string) => void, ids?: readonly string[]) {
  for (const d of ids ? ids.map(demo) : ALL_DEMOS) for (const mode of modes(d)) check(d, mode, rep(d, mode), `${d.id}, ${mode}`);
}
const hints = (d: Demo, mode: string, P: Pose) =>
  (d.readouts ?? []).map((r) => {
    const h = r.hint?.(r.value(P), mode) ?? '';
    return typeof h === 'string' ? { text: h, bad: false } : { text: h.text, bad: !!h.bad };
  });
const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

/** Toes drawn 2 to 5 cm under the floor, still to fix (docs/flat-demo-bugs.md). Take an id out once it's fixed. */
const TOES_TO_FIX = new Set(['split-squat', 'high-to-low-cable-fly', 'chest-supported-dumbbell-row', 'spider-curl', 'reverse-lunge', 'kickstand-rdl', 'farmer-carry']);

describe('the flat drawings', () => {
  test('never mark the right form wrong', () => {
    for (const d of ALL_DEMOS) for (const { P, t } of rep(d, 'right')) for (const h of hints(d, 'right', P)) assert.ok(!h.bad, `${d.id} says "${h.text}" in red at ${t.toFixed(2)} s of the right form`);
  });

  test('keep the feet out of the floor', () => {
    each((d, mode, frames, at) => {
      const low = Math.min(...frames.flatMap(({ P }) => SIDES.flatMap((s) => [P.legs[s].heel[1], P.legs[s].ball[1], P.legs[s].toe[1]])));
      if (TOES_TO_FIX.has(d.id)) assert.ok(low > -5.5, `${at}: a foot is ${(-low).toFixed(1)} cm under the floor`);
      else assert.ok(low > -1, `${at}: a foot is ${(-low).toFixed(1)} cm under the floor`);
    });
  });

  test('never jump from one frame to the next', () => {
    const points = (P: Pose): V3[] => [P.hip, P.neck, P.head, ...SIDES.flatMap((s) => [P.arms[s].e, P.arms[s].h, P.legs[s].knee, P.legs[s].ankle, P.legs[s].toe])];
    each((_d, _mode, frames, at) => {
      const all = frames.map((f) => points(f.P));
      const moved = all.slice(1).map((now, i) => now.map((q, j) => dist(q, all[i][j])));
      // a jump goes much further than the frames before and after it: a fast rep doesn't
      for (let i = 1; i < moved.length - 1; i++)
        moved[i].forEach((v, j) => assert.ok(v - Math.max(moved[i - 1][j], moved[i + 1][j]) < 3.5, `${at}: jumps ${v.toFixed(0)} cm at ${frames[i].t.toFixed(2)} s`));
    });
  });

  test('bend the limbs at the joints: the bones keep their lengths, and the wrists their bend', () => {
    each((d, mode, frames, at) => {
      for (const { P, p, k } of frames) {
        const was = d.drawn && d.pose(p, mode, k);
        for (const s of SIDES) {
          const A = P.arms[s];
          const L = P.legs[s];
          const bones: [V3, V3, number][] = [[A.s, A.e, 30], [A.e, A.w, 25], [L.hip, L.knee, 43], [L.knee, L.ankle, 43], [A.s, P.shoulder[s], 0], [L.hip, P.hipJoint[s], 0]];
          for (const [a, b, long] of bones) assert.ok(Math.abs(dist(a, b) - long) < 0.1, `${at}: a bone is ${dist(a, b).toFixed(1)} cm, not ${long}`);
          if (!was) continue;
          const B = was.arms[s];
          assert.ok(Math.abs(angleAt(A.e, A.w, A.h) - angleAt(B.e, B.w, B.h)) < 2, `${at}: the drawn wrist lost its bend`);
        }
      }
    });
  });

  test('keep a rope one length: the hands never part further than it reaches', () => {
    for (const [id, strand] of [['face-pull', 30], ['overhead-cable-extension', 23], ['overhead-rope-extension', 23]] as const)
      each((_d, _mode, frames, at) => {
        for (const { P } of frames) assert.ok(dist(P.arms.R.h, P.arms.L.h) <= 2 * (strand - 3) + 0.1, `${at}: the hands are ${dist(P.arms.R.h, P.arms.L.h).toFixed(0)} cm apart`);
      }, [id]);
  });

  test('keep a machine’s levers one length', () => {
    // where each lever turns, seen from the side
    for (const [id, x, y] of [['sagittal-row', 98, 132], ['chest-supported-t-bar-row', -75, 14]] as const)
      each((_d, _mode, frames, at) => {
        const far = frames.map(({ P }) => Math.hypot(P.arms.R.h[0] - x, P.arms.R.h[1] - y));
        assert.ok(spread(far) < 0.5, `${at}: the lever stretches ${spread(far).toFixed(1)} cm`);
      }, [id]);
  });

  test('keep a Smith machine’s rails where they are, whatever the lifter does wrong', () => {
    for (const id of ['smith-machine-bench-press', 'smith-incline-press', 'smith-shoulder-press', 'smith-shrug'])
      assert.ok(spread(modes(demo(id)).flatMap((mode) => rep(demo(id), mode).map(({ P }) => P.arms.R.h[0]))) < 0.5, `${id}: the rails move`);
  });

  test('keep hands that hold one thing together on it', () => {
    each((_d, _mode, frames, at) => {
      for (const { P } of frames) assert.ok(dist(P.arms.R.h, P.arms.L.h) < 11, `${at}: the hands are ${dist(P.arms.R.h, P.arms.L.h).toFixed(0)} cm apart on one dumbbell`);
    }, ['dumbbell-overhead-extension', 'dumbbell-pullover']);
  });
});

describe('the numbers’ words', () => {
  const says = (id: string, mode: string, when: (f: Frame) => boolean = () => true) => new Set(rep(demo(id), mode).filter(when).flatMap(({ P }) => hints(demo(id), mode, P).map((h) => h.text)));
  const top = (f: Frame) => f.p > 0.99;

  test('show at the end of a full rep, and not when it stops short', () => {
    for (const [id, words, short] of [
      ['machine-hip-thrust', 'fully extended', 'half'],
      ['smith-hip-thrust', 'fully extended', 'arch'],
      ['single-leg-hip-thrust', 'fully extended', 'half'],
      ['machine-glute-kickback', 'fully extended', 'short'],
      ['reverse-hyperextension', 'straight', 'short'],
      ['back-extension', 'straight', 'over'],
      ['smith-shoulder-press', 'almost straight', null],
    ] as const) {
      assert.ok(says(id, 'right', top).has(words), `${id}: "${words}" never shows at the top`);
      if (short) assert.ok(!says(id, short, top).has(words), `${id}: "${words}" shows at the top of "${short}"`);
    }
    for (const id of ['weighted-pull-up', 'chin-up', 'neutral-grip-pull-up']) assert.ok(says(id, 'right').has('full hang'), `${id}: never "full hang"`);
    assert.ok(says('weighted-chest-dip', 'right').has('upper arms parallel'));
    for (const words of ['stretched out', 'back over the knees']) assert.ok(says('ab-wheel-rollout', 'right').has(words), `never "${words}"`);
  });

  test('never praise a mistake for what it gets wrong', () => {
    for (const id of ['smith-shoulder-press', 'seated-barbell-press']) assert.ok(!says(id, 'half').has('bar at the chin'), id);
    assert.ok(!says('landmine-t-bar-row', 'round').has('about 45°: good'));
    assert.ok(!says('dumbbell-row', 'flare').has('at the hip'));
    assert.ok(!says('reverse-nordic', 'arch').has('hips bending'));
  });

  test('count the hips up to the top of a hip thrust, never back down', () => {
    for (const id of ['machine-hip-thrust', 'smith-hip-thrust', 'single-leg-hip-thrust', 'barbell-glute-bridge']) {
      const d = demo(id);
      const read = rep(d, 'right').map(({ P }) => d.readouts![0].value(P));
      const end = Math.max(...rep(d, 'right').filter(top).map(({ P }) => d.readouts![0].value(P)));
      assert.ok(Math.max(...read) - end < 1.5, `${id}: reaches ${Math.max(...read).toFixed(0)}°, then falls to ${end.toFixed(0)}°`);
    }
  });
});
