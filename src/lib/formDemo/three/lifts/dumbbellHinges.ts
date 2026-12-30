import { arm as armTo, sign, type Pose, type Side } from '../../body';
import { add, madd, mix, mul, norm, rot, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { AHEAD, aside, dumbbells, eachHand, SIDE, travel } from './dumbbells';
import { atBack, atHead, atHip, both, hip, hipTag, knee, kneeTag } from './parts';

/** Romanian deadlifts with dumbbells: on both feet, with one foot back as a kickstand, and on one leg. */

const FRONT: Lift3D['more'] = [{ id: 'front', label: 'Front', yaw: 90, pitch: 5 }];
const kneeOf = { id: 'knee', at: knee, r: 11, tag: kneeTag } satisfies Partial<Lift3D['arcs'][number]>;
const hipOf = { id: 'hip', at: hip, r: 14, tag: hipTag } satisfies Partial<Lift3D['arcs'][number]>;
const upperBack = (P: Pose): V3[] => [madd(madd(P.waist, P.thorax.u, 14), P.thorax.f, -5)];

const heavy = dumbbells({ thumb: AHEAD, half: 15, r: 8 });
const rdl: Lift3D = {
  ...heavy,
  hold: (P) => heavy.palms(aside(P, 32)),
  open: { yaw: 30, pitch: 9 },
  more: FRONT,
  travel,
  arcs: [
    { ...hipOf, label: 'Hip' },
    { ...kneeOf, label: 'Knee' },
  ],
  marks: [atHead, atHip, 'low', 'high'],
  faults: {
    round: { at: (P) => [madd(madd(P.waist, P.lumbar.f, -3), P.lumbar.u, -4)], r: 12 },
    squat: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee' },
    drift: { ...eachHand, view: SIDE },
    lean: { at: (P) => [P.waist], r: 11, arc: 'hip', view: SIDE },
  },
  plumb: { x: 5, top: 120 },
};

const pair = dumbbells({ thumb: AHEAD, half: 14, r: 7.5 });
const kickstand: Lift3D = {
  ...pair,
  hold: (P) => pair.palms(aside(P, 31.5)),
  one: 'R',
  open: { yaw: 32, pitch: 10 },
  more: FRONT,
  travel,
  arcs: [
    { ...hipOf, label: 'Hip' },
    { ...kneeOf, label: 'Front knee' },
  ],
  marks: [atBack, (P) => P.legs.R.toe, (P) => P.legs.L.heel],
  faults: {
    back: { at: (P) => [P.legs.L.heel], r: 8, view: { yaw: -30, pitch: 8 } },
    squat: { at: (P) => [P.legs.R.knee], r: 10, arc: 'knee', view: SIDE },
  },
};

/** The free hand open on the hip, wherever the pelvis has turned to. */
function onHip(P: Pose, s: Side): Pose {
  const { f, u, r } = P.pelvis;
  const k = sign(s);
  const A = P.arms[s];
  const hand = add(A.h, mul(r, 1.5 * k));
  const down = norm(add(add(mul(f, 0.75), mul(u, -0.65)), mul(r, -0.12 * k)));
  return { ...P, arms: { ...P.arms, [s]: armTo(P, s, { hand, handDir: down, elbow: sub(A.e, A.s), palm: mul(r, -k) }) } };
}
const LEFT: readonly Side[] = ['L'];
/** The free foot's toes clear of the floor as it comes down beside the other: the drawing's go under it. */
function toesUp(P: Pose): Pose {
  const { L } = P.legs;
  const turn = (v: V3) => rot(v, P.pelvis.r, 14 * sstep(24, 12, L.ankle[1]));
  const at = (p: V3) => add(L.ankle, turn(sub(p, L.ankle)));
  return { ...P, legs: { ...P.legs, L: { ...L, dir: turn(L.dir), up: turn(L.up), heel: at(L.heel), ball: at(L.ball), toe: at(L.toe) } } };
}
const opposite = dumbbells({ thumb: AHEAD, sides: LEFT, half: 14, r: 7.5 });
const singleLeg: Lift3D = {
  ...opposite,
  // (the dumbbell passes the free thigh, and hangs under the shoulder once that's behind)
  hold: (P) => opposite.palms(onHip(toesUp(aside(P, mix(19, 31, sstep(0.55, 0.95, P.thorax.u[1])), LEFT)), 'R')),
  one: 'R',
  across: true,
  open: { yaw: 36, pitch: 12 },
  more: FRONT,
  travel: (P) => P.arms.L.h,
  // (from the middle of the hips, as the number under the picture measures it: the pelvis can turn)
  arcs: [{ ...hipOf, label: 'Standing hip', at: (P) => [P.neck, P.hip, P.legs.R.knee] }],
  marks: [(P) => P.legs.R.knee, atHead, (P) => P.legs.L.ankle],
  faults: {
    open: { at: (P) => [P.legs.L.knee], r: 10, view: { yaw: -40, pitch: 20 } },
    round: { at: upperBack, r: 12, arc: 'hip', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-rdl': rdl,
  'kickstand-rdl': kickstand,
  'single-leg-rdl': singleLeg,
};
