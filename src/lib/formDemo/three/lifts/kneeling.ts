import type { Group } from 'three';
import { arm as armTo, type Arm, type Pose, type Side } from '../../body';
import { across, add, madd, mix3, mul, norm, sstep, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { plant } from '../settle';
import { carry, hipArc, k, overlapped, SIDE, still } from './bodyweight';
import { foot, post } from './benches';
import { kneeOf, roller, toesOn } from './machines';
import { atHead, lowBack } from './parts';

/** The body as one long lever from the knees: two Nordics with the ankles held, and the sissy squat on its toes. */

const FORWARD: V3 = [1, 0, 0];

/* ---------- Nordics ---------- */

/** a mat for the knees and shins, its top just under them */
const TOP = 2.4;
/** the roller over the ankles, on the shin side of the heels */
const HELD: V3 = [-33.5, 21, 0];
const anchored = (kit: Kit, g: Group) => {
  kit.box([-20, TOP / 2, 0], [74, TOP, 56], 0.8, kit.pad, g);
  roller(kit, g, HELD, 25, 5);
  for (const s of [-1, 1]) {
    const near = kit.screen([0, 0, s])(kit.frame, 0.16);
    kit.beam([HELD[0], 1, 31 * s], [HELD[0], HELD[1] + 3, 31 * s], 5, 5, near, g);
    kit.rod([HELD[0], HELD[1], 26 * s], [HELD[0], HELD[1], 31 * s], 1.6, kit.steel, g, 14);
    kit.beam([HELD[0] - 41, 3, 31 * s], [HELD[0] + 26, 3, 31 * s], 5, 5, kit.frame, g);
  }
  foot(kit, g, HELD[0] - 41, 68);
};

const reverse: Lift3D = {
  open: { yaw: 30, pitch: 8 },
  grip: { open: { R: 'loose', L: 'loose' } },
  hold: overlapped,
  build: still(anchored),
  travel: (P) => P.neck,
  curved: true,
  arcs: [kneeOf, hipArc],
  marks: ['low', (P, _l, _h, s) => madd(mix3(P.legs[s].hip, P.legs[s].knee, 0.5), P.legs[s].ant, 11), atHead],
  faults: {
    hips: { at: (P) => [P.hip], r: 14, arc: 'hip', view: SIDE, always: true },
    arch: { at: (P) => [lowBack(P)], r: 13, view: SIDE },
  },
  // (as far back as the head goes in the mistakes)
  frame: [[-122, 56, 0]],
};

/** The hands open flat on the floor to catch the body, and let go of it as it goes back up. */
const caught = (P: Pose): Pose => {
  const by = sstep(24, 4.5, P.arms.R.h[1]);
  if (by === 0) return P;
  const Q = plant(P, { surface: 0, fingers: FORWARD });
  const one = (s: Side): Arm => {
    const [A, B] = [P.arms[s], Q.arms[s]];
    const way = (a: V3, b: V3) => norm(mix3(a, b, by));
    return armTo({ ...P, shoulder: Q.shoulder }, s, {
      hand: mix3(A.h, B.h, by),
      handDir: way(norm(sub(A.h, A.w)), norm(sub(B.h, B.w))),
      elbow: norm(across(sub(A.e, A.s), norm(sub(A.h, A.s)))),
      palm: way(A.palm, B.palm),
    });
  };
  return { ...P, arms: { R: one('R'), L: one('L') } };
};
const nordic: Lift3D = {
  open: { yaw: -30, pitch: 11 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: { open: { R: 'loose', L: 'loose' }, curl: () => [6, 10] },
  hold: caught,
  build: still(anchored),
  travel: (P) => P.neck,
  curved: true,
  arcs: [kneeOf, hipArc],
  marks: [(P, _l, _h, s) => add(P.arms[s].h, [0, 6, 4 * k(s)]), 'high', 'low'],
  faults: {
    hips: { at: (P) => [P.hip], r: 14, arc: 'hip', view: SIDE },
    drop: { at: (P) => [P.neck], r: 13, view: SIDE, always: true },
  },
};

/* ---------- sissy squat ---------- */

/** the balls of the feet on the floor, where the drawing has them this much above it */
const DOWN = 5;
/** the hand on the hip, open, its fingers forward and down over it */
const onHip = (P: Pose): Pose => {
  const { f, u, r } = P.pelvis;
  const A = P.arms.R;
  const way = norm(add(add(mul(f, 0.75), mul(u, -0.65)), mul(r, -0.12)));
  return { ...P, arms: { ...P.arms, R: armTo(P, 'R', { hand: madd(A.h, r, 1.5), handDir: way, elbow: sub(A.e, A.s), palm: mul(r, -1) }) } };
};
const sissy: Lift3D = {
  open: { yaw: 34, pitch: 8 },
  grip: { bar: [0, 1, 0], open: { R: 'loose' } },
  hold: (P) => onHip(toesOn(carry(P, [0, -DOWN, 0]), FORWARD)),
  build: still((kit, g) => post(kit, g, [21, 116, -30], [0, -34])),
  travel: (P) => add(P.legs.R.hip, [0, 0, 14]),
  arcs: [kneeOf, hipArc],
  marks: [(P, _l, _h, s) => madd(P.legs[s].knee, P.legs[s].ant, 8), 'high', atHead],
  faults: {
    hips: { at: (P) => [P.hip], r: 14, arc: 'hip', view: SIDE },
    short: { at: (P) => [P.legs.R.knee, P.legs.L.knee], r: 10, arc: 'knee', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'reverse-nordic': reverse,
  'nordic-curl': nordic,
  'sissy-squat': sissy,
};
