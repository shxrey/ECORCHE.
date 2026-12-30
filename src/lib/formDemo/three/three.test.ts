import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { APPROVED_3D, GROUP_3D, IN_3D } from '@/content/formDemos/three';
import { ALL_DEMOS } from '@/content/formDemos/all';
import type { Pose } from '../body';
import { progressOf, phaseAt, repLength, tempoOf, type Demo } from '../demo';
import { add, dist, norm, type V3 } from '../math';
import type { MuscleId } from '../muscles';
import { arcAngle, type Lift3D } from './lift';
import { FILES } from './lifts';
import { loadFigure } from './mannequin';
import { FIGURE } from './mannequin.data';
import { inflate, STEP, unpackMesh } from './mesh';
import { pack } from '../../../../scripts/mannequin/pack';
import { inTheRound } from './settle';
import { BONE_COUNT, restBones, restPose, sideBone, skinMatrices, trunkBone } from './skeleton';

/** The 3D form demos: the mannequin's packed skin, the bones that move it, and what each lift pins to it. */

const flat = ALL_DEMOS.filter((d) => IN_3D.has(d.id));
/** as the 3D plays them */
let demos: Demo[] = [];
const LIFTS: Record<string, Lift3D> = {};
let figure: Awaited<ReturnType<typeof loadFigure>>;
before(async () => {
  figure = await loadFigure();
  for (const load of Object.values(FILES)) Object.assign(LIFTS, (await load()).LIFTS);
  demos = flat.map((d) => inTheRound(d, LIFTS[d.id]));
});

/** Every moment worth looking at: 9 through the rep, in every mode. */
const moments = (d: Demo): { mode: string; P: Pose; right: Pose }[] =>
  ['right', ...d.mistakes.map((m) => m.id)].flatMap((mode) =>
    Array.from({ length: 9 }, (_, i) => {
      const pose = (m: string) => {
        const t = tempoOf(d, m);
        const ph = phaseAt((i / 9) * repLength(tempoOf(d, mode)), t);
        return d.pose(progressOf(ph), m, ph.k);
      };
      return { mode, P: pose(mode), right: pose('right') };
    }),
  );

/** Where a point of the resting body goes when bone b carries it. */
const carry = (M: Float32Array, b: number, p: V3): V3 => [0, 1, 2].map((r) => M[16 * b + r] * p[0] + M[16 * b + 4 + r] * p[1] + M[16 * b + 8 + r] * p[2] + M[16 * b + 12 + r]) as unknown as V3;

describe('the mannequin', () => {
  test('its skin is whole: both halves, sound weights, within a phone-sized budget', () => {
    const at = figure.geometry.getAttribute('position');
    const n = at.count;
    assert.ok(n > 14000 && n < 24000, `${n} points`);
    assert.equal(figure.geometry.getIndex()!.count, FIGURE.triangles * 6);
    const weights = figure.geometry.getAttribute('skinWeight').array as Uint8Array;
    const bones = figure.geometry.getAttribute('skinIndex').array as Uint8Array;
    for (let i = 0; i < n; i++) {
      assert.equal(weights[4 * i] + weights[4 * i + 1] + weights[4 * i + 2] + weights[4 * i + 3], 255);
      for (let k = 0; k < 4; k++) assert.ok(bones[4 * i + k] < BONE_COUNT);
    }
    let top = 0;
    for (let i = 0; i < n; i++) top = Math.max(top, at.getY(i));
    assert.ok(top > 174 && top < 182, `${top} cm tall`);
  });

  test('has every muscle the 3D demos light, on both sides', () => {
    for (const id of new Set(demos.flatMap((d) => d.muscles.map((m) => m.m)))) {
      const depth = figure.muscle(id as MuscleId);
      const lit = { R: 0, L: 0 };
      for (let i = 0; i < depth.length; i++) if (depth[i] > 100 && figure.side[i]) lit[figure.side[i] > 0 ? 'R' : 'L']++;
      assert.ok(lit.R > 20 && lit.R === lit.L, `${id}: ${lit.R} and ${lit.L} points`);
    }
  });
});

describe('an open hand', () => {
  test('takes the place of one fist: sound weights, nothing left of the fist, the other side as it was', async () => {
    const open = await loadFigure(['L']);
    const n = open.geometry.getAttribute('position').count;
    const weights = open.geometry.getAttribute('skinWeight').array;
    const bones = open.geometry.getAttribute('skinIndex').array;
    for (let i = 0; i < n; i++) {
      assert.equal(weights[4 * i] + weights[4 * i + 1] + weights[4 * i + 2] + weights[4 * i + 3], 255);
      for (let k = 0; k < 4; k++) assert.ok(bones[4 * i + k] < BONE_COUNT);
    }
    const [was, now] = [figure, open].map((f) => {
      const used = new Set(f.geometry.getIndex()!.array);
      const at = f.geometry.getAttribute('position');
      const { w, h } = restPose().arms.R;
      const near = (k: 1 | -1) => [...used].filter((i) => f.side[i] === k && dist([at.getX(i), at.getY(i), k * at.getZ(i)], h) < dist(w, h));
      return { used, right: near(1), left: near(-1) };
    });
    assert.ok(Math.max(...now.used) < n);
    assert.deepEqual(now.right, was.right);
    const own = figure.geometry.getAttribute('position').count;
    assert.ok(now.left.length > 500 && now.left.every((i) => i >= own), 'the left hand is all the open one’s points');
  });
});

describe('packing a mesh', () => {
  test('gives back the same triangles, points and bones', async () => {
    // a dome with an open rim, like the half figure's, and its corners shuffled
    const [across, up] = [24, 9];
    const at: V3[] = [];
    const tris: number[] = [];
    for (let j = 0; j <= up; j++)
      for (let i = 0; i < across; i++) {
        const [a, b] = [(i / across) * 2 * Math.PI, (j / up) * 1.3];
        at.push([20 * Math.cos(a) * Math.cos(b), 20 * Math.sin(b), 20 * Math.sin(a) * Math.cos(b)]);
        if (j === up) continue;
        const [p, q] = [j * across + i, j * across + ((i + 1) % across)];
        tris.push(p, p + across, q, q, p + across, q + across);
      }
    const n = at.length;
    const bones = Uint8Array.from({ length: 4 * n }, (_, i) => [i % 7, 9, 12, 20][i & 3]);
    const shares = Uint8Array.from({ length: 4 * n }, (_, i) => [90 + (i % 40), 100 - (i % 40), 40, 25][i & 3]);
    for (let i = 0; i < n; i++) shares[4 * i + 3] = 255 - shares[4 * i] - shares[4 * i + 1] - shares[4 * i + 2];
    const chest = Uint8Array.from({ length: n }, (_, i) => (i > 60 && i < 90 ? 200 : 0));
    const { figure: packed, order } = pack(
      { at, normal: at.map(norm), crease: Uint8Array.from({ length: n }, (_, i) => (i * 5) & 255), bones, shares, index: tris, muscles: { chest } },
      (b) => Buffer.from(b).toString('base64'),
    );
    const got = unpackMesh(packed, await inflate(packed));
    const old = (v: number) => order[v];
    const turned = (t: number[]) => {
      const k = t.indexOf(Math.min(...t));
      return [t[k], t[(k + 1) % 3], t[(k + 2) % 3]].join();
    };
    const all = (ix: ArrayLike<number>, name = (v: number) => v) => Array.from({ length: ix.length / 3 }, (_, t) => turned([0, 1, 2].map((k) => name(ix[3 * t + k])))).sort();
    assert.deepEqual(all(got.index, old), all(tris));
    for (let i = 0; i < n; i++) {
      const v = old(i);
      assert.ok(dist([got.at[3 * i], got.at[3 * i + 1], got.at[3 * i + 2]], at[v]) < STEP);
      assert.equal(got.crease[i], (v * 5) & 255);
      const load = (b: Uint8Array, w: Uint8Array, j: number) => [0, 1, 2, 3].filter((k) => w[4 * j + k]).map((k) => `${b[4 * j + k]}:${w[4 * j + k]}`).sort();
      assert.deepEqual(load(got.bones, got.shares, i), load(bones, shares, v));
    }
  });
});

describe('the bones', () => {
  test('leave the resting body where it is', () => {
    const M = skinMatrices(restPose(), {}, new Float32Array(16 * BONE_COUNT));
    for (const b of restBones().bones) {
      const p: V3 = [b.p.x, b.p.y, b.p.z];
      for (let i = 0; i < BONE_COUNT; i++) assert.ok(dist(carry(M, i, p), p) < 0.01);
    }
  });

  test('carry the joints to where every pose of every 3D demo has them', () => {
    const rest = restPose();
    const M = new Float32Array(16 * BONE_COUNT);
    for (const d of demos)
      for (const { mode, P } of moments(d)) {
        skinMatrices(P, LIFTS[d.id].grip, M);
        for (const x of M) assert.ok(Number.isFinite(x));
        const near = (what: string, b: number, from: V3, to: V3, by: number) => {
          const off = dist(carry(M, b, from), to);
          assert.ok(off < by, `${d.id} ${mode}: ${what} is ${off.toFixed(1)} cm off`);
        };
        near('head', trunkBone('head'), rest.head, P.head, 1);
        for (const s of ['R', 'L'] as const) {
          near('knee', sideBone('shin', s), rest.legs[s].knee, P.legs[s].knee, 0.5);
          near('ankle', sideBone('shin', s), rest.legs[s].ankle, P.legs[s].ankle, 0.5);
          near('elbow', sideBone('upper2', s), rest.arms[s].e, P.arms[s].e, 0.5);
          near('grip', sideBone('hand', s), rest.arms[s].h, P.arms[s].h, 1.5);
        }
      }
  });
});

describe('settling a pose for 3D', () => {
  test('leaves every joint where the flat drawing has it, but for what a lift moves on purpose', () => {
    for (const [k, d] of flat.entries()) {
      if (LIFTS[d.id].hold) continue;
      const played = moments(demos[k]);
      for (const [i, { mode, P }] of moments(d).entries())
        for (const s of ['R', 'L'] as const) {
          const [A, L] = [played[i].P.arms[s], played[i].P.legs[s]];
          for (const j of ['s', 'e', 'w', 'h'] as const) assert.ok(dist(A[j], P.arms[s][j]) < 1e-6, `${d.id}, ${mode}: ${s} arm, ${j}`);
          for (const j of ['hip', 'knee', 'ankle'] as const) assert.ok(dist(L[j], P.legs[s][j]) < 1e-6, `${d.id}, ${mode}: ${s} leg, ${j}`);
          // (a foot that was on upside down is turned the right way up)
          if (APPROVED_3D.has(d.id)) for (const j of ['heel', 'ball', 'toe'] as const) assert.ok(dist(L[j], P.legs[s][j]) < 1e-6, `${d.id}, ${mode}: ${s} foot, ${j}`);
        }
    }
  });

  test('moves a bar off the body by no more than a hand’s width or so, over feet that stay put', () => {
    /** where the drawing and the round part ways on purpose */
    const FARTHER: Record<string, number> = {
      'ez-preacher-curl, lift': 23, // the drawing tips the elbows down through the pad: here they lift off it, as the words say
      'skull-crusher, flare': 25, // it slides the hands out along the bar: here they keep their grip
      'meadows-row': 24, // it draws the bar's end straight up: here it swings round its pivot, off to the working side
      'cable-pushdown, lean': 18, // it runs the bar into the thighs of a lifter who leans over it: here it stops on them
      'straight-arm-pullover': 18, // the same, at the bottom of the sweep
      'straight-arm-pullover, swing': 23,
      'face-pull': 18, // it parts the hands wider than a rope is long: here they stay on its ends, and finish beside the ears
      'overhead-cable-extension, flare': 34, // the same: the elbows flare, the hands stay on the rope
      'overhead-rope-extension, flare': 34,
      'dumbbell-overhead-extension, flare': 54, // it lets go of the dumbbell: here both palms stay under its plate
      'hammer-preacher-curl, lift': 19, // the elbows go down through the pad, as on the EZ bar
      'arnold-press, arch': 18, // it tips the lifter back through the bench: here the shoulders stay on it
      'goblet-squat': 17, // the 3D chest is deeper, and the palms go under the plate
      'dumbbell-side-bend, both': 34, // it hangs the second dumbbell inside the hips: here it's beside them
      'suitcase-carry, away': 18, // the same, with the only one
      'pec-deck-fly, bent': 18, // it runs the fists through each other: here they stop side by side
      'sagittal-row': 20, // it ends the row with the fist in the belly: here it's beside the ribs
      'sagittal-row, twist': 21, // and lets the resting hand slide off its handle: here it holds on
      'dumbbell-row, flare': 23, // it folds the elbow shut, the dumbbell in the shoulder: here it hangs under the elbow
    };
    /** it draws these feet pressed on an upright plate, the heels under the floor: here they're higher, on a sloping one, and just as still */
    const ON_A_PLATE = ['seated-cable-row', 'close-grip-row', 'flexion-row'];
    /** the whole lifter higher than drawn, cm: up on a step or on higher bars, where the drawing's feet go through the floor, or resting on the floor or a mat with a thicker 3D body; the sissy squat's toes come down to the floor */
    const HIGHER: Record<string, number> = { 'cable-glute-kickback': 8, 'triceps-dip': 8, 'ab-wheel-rollout': 2.6, 'lying-leg-raise': 3, 'sissy-squat': -5 };
    /** hanging from a bar, the feet in the air: the body swings back so the bar clears the face, or the legs stop where the toes meet it, by no more than this, cm */
    const HANGING: Record<string, number> = { 'weighted-pull-up': 6.1, 'chin-up': 6.6, 'toes-to-bar': 10.6 };
    /** it folds these ankles further than an ankle goes, or the thighs into the ribs: here the feet are elsewhere on a plate that tilts away, by no more than this, cm */
    const ON_A_SLED: Record<string, number> = { 'leg-press': 30, 'single-leg-press': 5 };
    /** its kick brings the hips up and the feet with them, then drops both back in one frame: here they settle on the way down, cm */
    const KICKED: Record<string, number> = { 'leg-extension, swing': 1 };
    /** it slides the rails to the lifter: here they never move, and the lifter is that far out of place, feet and all, cm */
    const ON_RAILS: Record<string, number> = { 'smith-machine-bench-press, high': 12.93, 'smith-incline-press, high': 8.66, 'smith-shoulder-press, far': -14, 'smith-shrug, far': -10.11 };
    for (const [k, d] of flat.entries()) {
      if (!LIFTS[d.id].hold) continue;
      const played = moments(demos[k]);
      for (const [i, { mode, P }] of moments(d).entries())
        for (const s of ['R', 'L'] as const) {
          const by = dist(played[i].P.arms[s].h, P.arms[s].h);
          assert.ok(by < (FARTHER[`${d.id}, ${mode}`] ?? FARTHER[d.id] ?? 15), `${d.id}, ${mode}: the ${s} hand is ${by.toFixed(1)} cm from where the drawing has it`);
          const stays = ON_A_PLATE.includes(d.id) ? played[0].P : P;
          const off = ON_RAILS[`${d.id}, ${mode}`];
          assert.ok(dist(played[i].P.legs[s].ankle, add(stays.legs[s].ankle, [off ?? 0, HIGHER[d.id] ?? 0, 0])) < (KICKED[`${d.id}, ${mode}`] ?? ON_A_SLED[d.id] ?? HANGING[d.id] ?? (off ? 0.02 : 1e-6)), `${d.id}, ${mode}: the ${s} foot moved`);
        }
    }
  });

  test('keeps a Smith machine’s bar on its rails, in the right form and in every mistake', () => {
    const onRails = demos.filter((d) => GROUP_3D.get(d.id)!.startsWith('smith-'));
    assert.equal(onRails.length, IN_3D.has('smith-rdl') ? 8 : 0);
    for (const d of onRails) {
      const at = moments(d).flatMap(({ P }) => [P.arms.R.h[0], P.arms.L.h[0]]);
      assert.ok(Math.max(...at) - Math.min(...at) < 0.02, `${d.id}: the bar moves ${(Math.max(...at) - Math.min(...at)).toFixed(2)} cm forward and back`);
    }
  });
});

describe('the 3D lifts', () => {
  test('are the ones the player is told about, each in its own group’s file', async () => {
    for (const [group, load] of Object.entries(FILES)) assert.deepEqual(Object.keys((await load()).LIFTS).sort(), [...IN_3D].filter((id) => GROUP_3D.get(id) === group).sort(), group);
    assert.equal(demos.length, IN_3D.size);
    for (const id of APPROVED_3D) assert.ok(GROUP_3D.has(id), id);
  });

  test('mark every step and ring every mistake, on a joint that really strays', () => {
    for (const d of demos) {
      const lift = LIFTS[d.id];
      assert.equal(lift.marks.length, d.steps.length, `${d.id}: a mark for each step`);
      assert.deepEqual(Object.keys(lift.faults).sort(), d.mistakes.map((m) => m.id).sort(), `${d.id}: a ring for each mistake`);
      for (const m of d.mistakes) {
        const fault = lift.faults[m.id];
        if (fault.arc) assert.ok(lift.arcs.some((a) => a.id === fault.arc));
        if (fault.always) continue;
        const strays = Math.max(
          ...moments(d)
            .filter((x) => x.mode === m.id)
            .flatMap(({ P, right }) => fault.at(P, 'R').map((p, i) => dist(p, fault.at(right, 'R')[i]))),
        );
        assert.ok(strays > 2, `${d.id} ${m.id}: the ringed joint moves only ${strays.toFixed(1)} cm`);
      }
      // halfway through the rep, or at its start for the woodchop, whose chest turns through straight ahead on the way
      const at = d.id === 'cable-woodchop' ? 0 : 0.5;
      for (const a of lift.arcs) {
        const v = arcAngle(a, d.pose(at, 'right', 'ecc'), 'R');
        assert.ok(v > 5 && v < 180, `${d.id} ${a.id}: ${v}°`);
      }
    }
  });
});
