import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, mix3, neg, norm, rot, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { step } from './benches';
import { holding, OVER, tower } from './cables';
import { at, base, loaded, pad, riding, toesOn } from './machines';
import { atHead, both, type Mark } from './parts';

/** The calf machines: the balls of the feet on the edge of a block, and the load on the shoulders, the thighs or the hips. */

const X: V3 = [1, 0, 0];
const Z: V3 = [0, 0, 1];
const SIDE = { yaw: 6, pitch: 5 };
const low = (P: Pose): V3 => P.legs.R.heel;
/** a hand moved to `to` on the right, and its mirror on the left */
const hands = (P: Pose, to: V3): Pose => nudge(P, [to[0] - P.arms.R.h[0], to[1] - P.arms.R.h[1], to[2] - P.arms.R.h[2]]);

const ankleArc: Lift3D['arcs'][number] = { id: 'ankle', label: 'Ankle', at: (P, s) => [P.legs[s].knee, P.legs[s].ankle, P.legs[s].ball], r: 11, tag: (P, s) => add(P.legs[s].ankle, [21, 15, 0]) };
/** where a calf raise's steps are told apart: under the heel, on the calf where the stretch is felt, and past the toes */
const atHeel: Mark = (P, _l, _h, s) => madd(P.legs[s].heel, P.legs[s].dir, -5);
const atCalf: Mark = (P, _l, _h, s) => madd(mix3(P.legs[s].knee, P.legs[s].ankle, 0.24), P.legs[s].ant, -10);
const atToes: Mark = (P, _l, _h, s) => add(P.legs[s].toe, [7, -3, s === 'R' ? 8 : -8]);

const heels = { at: (P) => both((s) => P.legs[s].heel), r: 8, view: SIDE } satisfies Lift3D['faults'][string];
const calves = {
  travel: low,
  arcs: [ankleArc],
  marks: [atHead, atHeel, atCalf, atToes],
} satisfies Partial<Lift3D>;

/* ---------- standing: pads on the shoulders ---------- */

/** what the shoulder pads' lever turns on, level with the neck halfway up */
const PIVOT: V3 = [60, 160, 0];
/** a point on the lever: so far toward the pivot from over the neck, and so far above that line */
const onLever = (P: Pose, ahead: number, up: number, z = 0): V3 => {
  const way = norm(sub(PIVOT, P.neck));
  return at(madd(madd(P.neck, way, ahead), rot(way, Z, 90), up), z);
};
const forward = holding((P) => norm(sub(P.neck, PIVOT)));
const standing: Lift3D = {
  ...calves,
  grip: forward.grip,
  hold: (P) => forward.palms(hands(toesOn(P, X), onLever(P, 16, 3.4, 15))),
  build(kit, set, start) {
    const still = new Group();
    step(kit, still, [16, 12, 0], 36, 54);
    const MAST = 76;
    kit.beam([34, 3, 0], [MAST, 3, 0], 6, 6, kit.frame, still);
    const { raise, frame, steel } = tower(kit, still, { x: MAST, top: 170, wide: 18, from: X });
    for (const k of [-1, 1]) kit.beam([MAST, 160, 18 * k], at(PIVOT, 18 * k), 6, 5, frame, still);
    kit.rod(at(PIVOT, -21), at(PIVOT, 21), 2, steel, still, 20);
    kit.pulley([MAST, 163, 0], 4, still, steel);
    set.add(still);
    kit.weld(still, false);
    const line = kit.cableLine(set);

    const { g, move } = riding(set, start, (P) => [P.neck, sub(PIVOT, P.neck)]);
    const on = (ahead: number, up: number, z: number) => onLever(start, ahead, up, z);
    const out = neg(rot(norm(sub(PIVOT, start.neck)), Z, 90));
    for (const k of [-1, 1]) {
      pad(kit, g, on(-0.6, 2.4, 15 * k), out, 19, 12, 6);
      kit.beam(on(-8, 13.4, 15 * k), at(PIVOT, 13 * k), 5, 4, kit.frame, g);
      kit.beam(on(-0.6, 8, 15 * k), on(-0.6, 12.4, 15 * k), 6, 4, kit.frame, g);
      kit.rod(at(PIVOT, 11 * k), at(PIVOT, 15.4 * k), 4.6, kit.iron, g, 28);
      // the handles, ahead of the pads
      kit.rod(on(8, 3.4, 15 * k), on(27, 3.4, 15 * k), 1.6, kit.rubber, g);
      kit.ball(on(27, 3.4, 15 * k), 1.95, kit.rubber, g);
      kit.beam(on(25, 4, 15 * k), on(25, 9, 14.4 * k), 2.6, 2.6, kit.frame, g);
    }
    kit.beam(on(-8, 13.4, -17), on(-8, 13.4, 17), 4.4, 4.4, kit.frame, g);
    kit.weld(g);
    return {
      update(P) {
        move(P);
        line(raise(Math.max(0, P.neck[1] - start.neck[1]) * 0.8), [MAST, 162, 0]);
      },
    };
  },
  open: { yaw: -28, pitch: 7 },
  more: [{ id: 'side', label: 'Side', yaw: 6, pitch: 5 }],
  faults: {
    bounce: { ...heels, always: true },
    short: { ...heels, arc: 'ankle' },
    knees: { at: (P) => both((s) => P.legs[s].knee), r: 10, view: SIDE },
  },
  frame: [[10, 182, 0]],
};

/* ---------- seated: a pad on the thighs ---------- */

const over = holding(OVER);
/** a point over the knees: so far along the thighs from them, and so far above their middle line */
const onThighs = ({ hip, legs: { R } }: Pose, along: number, up: number, z = 0): V3 => {
  const way = norm(sub(at(R.knee, 0), at(hip, 0)));
  return at(madd(madd(R.knee, way, along), rot(way, Z, 90), up), z);
};
const FRONT: V3 = [68, 44, 0];
const seated: Lift3D = {
  ...calves,
  ...over,
  hold: (P) => over.palms(hands(toesOn(P, X), onThighs(P, -6, 16.2, 21))),
  build(kit, set, start) {
    const still = new Group();
    kit.padAt([-40, 53, 0], 32, 38, 7, still);
    kit.beam([-40, 3, 0], [-40, 46, 0], 8, 8, kit.frame, still);
    base(kit, still, -58, 78, [54, 50]);
    step(kit, still, [30, 12, 0], 30, 54);
    kit.beam([FRONT[0], 3, 0], [FRONT[0], 36, 0], 7, 7, kit.frame, still);
    for (const k of [-1, 1]) kit.beam([FRONT[0], 32, 5 * k], at(FRONT, 5 * k), 6, 2, kit.frame, still);
    kit.rod(at(FRONT, -7), at(FRONT, 7), 2, kit.steel, still, 20);
    set.add(still);
    kit.weld(still, false);

    // the pad lies along the thighs, whatever the lever's angle, with the handles over it
    const rest = riding(set, start, (P) => [P.legs.R.knee, sub(at(P.legs.R.knee, 0), at(P.hip, 0))]);
    const on = (along: number, up: number, z = 0) => onThighs(start, along, up, z);
    pad(kit, rest.g, on(-6, 6.2), neg(sub(on(0, 1), on(0, 0))), 15, 42, 6);
    kit.beam(on(-6, 14, -23), on(-6, 14, 23), 6, 1.6, kit.frame, rest.g);
    kit.rod(on(-6, 16.2, -30), on(-6, 16.2, 30), 1.6, kit.rubber, rest.g);
    for (const k of [-1, 1]) kit.ball(on(-6, 16.2, 30 * k), 1.95, kit.rubber, rest.g);
    kit.weld(rest.g);
    // and turns on the end of the lever, which has the weight on it
    const joint = (P: Pose) => onThighs(P, -4, 14);
    const lever = riding(set, start, (P) => [joint(P), sub(FRONT, joint(P))]);
    const from = joint(start);
    kit.beam(from, FRONT, 7, 5, kit.frame, lever.g);
    kit.rod(at(from, -4), at(from, 4), 3.4, kit.iron, lever.g, 24);
    kit.rod(at(FRONT, -3.6), at(FRONT, 3.6), 5, kit.iron, lever.g, 28);
    loaded(kit, lever.g, add(mix3(from, FRONT, 0.55), [0, 5, 0]), 6, { r: 17, count: 2, thick: 4, from: 0 });
    kit.weld(lever.g);
    return {
      update(P) {
        rest.move(P);
        lever.move(P);
      },
    };
  },
  open: { yaw: 24, pitch: 9 },
  marks: [(P) => add(P.legs.R.knee, [-6, 24, 0]), atHeel, atCalf, atToes],
  faults: { bounce: { ...heels, always: true }, short: { ...heels, arc: 'ankle' } },
};

/* ---------- bent over: a pad on the hips ---------- */

const HIGH: V3 = [94, 157, 0];
const donkey: Lift3D = {
  ...calves,
  grip: { bar: [0, 1, 0] },
  hold: (P) => toesOn(P, X),
  build(kit, set, start) {
    const still = new Group();
    step(kit, still, [15, 14, 0], 34, 56);
    kit.beam([HIGH[0], 3, 0], [HIGH[0], 149, 0], 8, 8, kit.frame, still);
    base(kit, still, 30, 104, [56, 58]);
    // the pad for the forearms, and its handles
    kit.padAt([57, 80.6, 0], 32, 46, 6, still);
    kit.beam([48, 72, 0], [HIGH[0], 72, 0], 6, 6, kit.frame, still);
    const h = start.arms.R.h;
    kit.beam([h[0], 72, -19], [h[0], 72, 19], 4.4, 4.4, kit.frame, still);
    for (const k of [-1, 1]) {
      kit.rod([h[0], 72, h[2] * k], [h[0], h[1] + 9, h[2] * k], 1.6, kit.rubber, still);
      kit.ball([h[0], h[1] + 9, h[2] * k], 1.95, kit.rubber, still);
      kit.beam([HIGH[0], 146, 5 * k], at(HIGH, 5 * k), 7, 2, kit.frame, still);
    }
    kit.rod(at(HIGH, -7), at(HIGH, 7), 2, kit.steel, still, 20);
    set.add(still);
    kit.weld(still, false);

    const { g, move } = riding(set, start, (P) => [P.hip, sub(HIGH, P.hip)]);
    const { u, f } = start.pelvis;
    const on = (up: number, off: number) => madd(madd(start.hip, u, up), f, -off);
    pad(kit, g, on(0, 11.2), f, 24, 32, 7);
    // the lever over the back, its weights out behind the hips
    const end = add(on(-26, 30), [0, 3, 0]);
    kit.beam(end, HIGH, 7, 5, kit.frame, g);
    kit.beam(on(0, 19), on(0, 33), 8, 7, kit.frame, g);
    kit.rod(at(HIGH, -3.6), at(HIGH, 3.6), 5, kit.iron, g, 28);
    loaded(kit, g, end, 5, { r: 17, count: 2, thick: 4, from: 0 });
    kit.weld(g);
    return { update: move };
  },
  open: { yaw: -34, pitch: 8 },
  more: [{ id: 'side', label: 'Side', yaw: 6, pitch: 5 }],
  marks: [atHeel, (P, _l, _h, s) => madd(P.legs[s].knee, P.legs[s].ant, 9), (P) => madd(P.waist, P.lumbar.f, -14)],
  faults: {
    knees: { at: (P) => both((s) => P.legs[s].knee), r: 10, view: SIDE },
    low: { ...heels, arc: 'ankle' },
  },
  frame: [[-46, 140, 0]],
};

export const LIFTS: Record<string, Lift3D> = {
  'standing-calf-raise': standing,
  'seated-calf-raise': seated,
  'donkey-calf-raise': donkey,
};
