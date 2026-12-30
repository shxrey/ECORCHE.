import { arm as armTo, swingPose, type Pose, type Side } from '../../body';
import { mul, norm, sstep, sub } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { crossBench, incline, preacher } from './benches';
import { offPad } from './clear';
import { dumbbells, eachElbow, eachHand, elbows, FRONT, OUT, SIDE, travel } from './dumbbells';
import { atElbow, atHead } from './parts';

/** Dumbbell curls braced on something: a thigh, a preacher bench, an incline. */

const RIGHT: readonly Side[] = ['R'];
const short = { ...eachHand, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
const lifts = { ...eachElbow, view: SIDE } satisfies Lift3D['faults'][string];
const one = { at: (P) => [P.arms.R.e], r: 8 } satisfies Lift3D['faults'][string];
const oneHand = { at: (P) => [P.arms.R.h], r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];

/* ---------- concentration curl: the elbow against the thigh ---------- */

const braced = dumbbells({ thumb: OUT, sides: RIGHT, on: (kit, g) => crossBench(kit, g, -4, 41, { wide: 76, deep: 34 }) });
/** degrees */
const LOWER = 5;
const KNEE_IN = 16;
/**
 * The drawing's elbow stops short of the thigh. Here the lifter leans a little
 * lower and the knee comes in to meet it, about the line from hip to ankle, so
 * it bends as much and the foot stays put.
 */
function against(P: Pose): Pose {
  const { R, L } = P.legs;
  const Q = swingPose(P, P.hip, [0, 0, 1], -LOWER);
  const { hip, knee, ant } = swingPose(P, R.hip, norm(sub(R.hip, R.ankle)), KNEE_IN).legs.R;
  const free = P.arms.L;
  const left = armTo(Q, 'L', { hand: free.h, elbow: sub(free.e, free.s), handDir: norm(sub(free.h, free.w)), palm: free.palm });
  const met = { ...Q, legs: { R: { ...R, hip, knee, ant }, L }, arms: { R: Q.arms.R, L: left } };
  // (the dumbbell hangs clear of the shin)
  return braced.palms(nudge(met, mul([1.5, 0, -2.5], sstep(60, 34, Q.arms.R.h[1])), RIGHT));
}
const concentration: Lift3D = {
  ...braced,
  hold: against,
  one: 'R',
  open: { yaw: 58, pitch: 10 },
  travel,
  arcs: elbows,
  marks: [atElbow, 'high', 'low'],
  faults: { lift: { ...one, view: FRONT }, short: { ...oneHand, view: undefined } },
};

/* ---------- preacher curls ---------- */

const single = dumbbells({ thumb: OUT, sides: RIGHT, on: (kit, g) => preacher(kit, g, -45, 6, 36, 44) });
const preacherCurl: Lift3D = {
  ...single,
  hold: single.palms,
  one: 'R',
  open: { yaw: 36, pitch: 10 },
  more: [
    { id: 'side', label: 'Side', yaw: 0, pitch: 4 },
    { id: 'front', label: 'Front', yaw: 90, pitch: 6 },
  ],
  travel,
  arcs: elbows,
  marks: [atElbow, 'high', 'low'],
  faults: { short: oneHand, lift: { ...one, view: SIDE } },
};
const hammers = dumbbells({ r: 6.2, on: (kit, g) => preacher(kit, g, -33, 11.5, 39, 44) });
const hammer: Lift3D = {
  ...hammers,
  // (as the elbows lift, the dumbbells would come up into the face)
  hold: (P, { p, mode }) => hammers.palms(mode === 'lift' ? nudge(offPad(P), [5.5 * p, -2 * p, 0]) : P),
  open: { yaw: 38, pitch: 10 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 6 }],
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { lift: lifts, short, drop: { ...eachHand, always: true } },
};

/* ---------- incline curl: the arms hanging behind the body ---------- */

const hanging = dumbbells({ thumb: OUT, on: (kit, g) => incline(kit, g, -45, -78, 58) });
const inclineCurl: Lift3D = {
  ...hanging,
  // (wide enough for the dumbbells to pass the hips)
  hold: (P) => hanging.palms(nudge(P, [0, 0, 8])),
  open: { yaw: 34, pitch: 9 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 6 }],
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { forward: lifts, short },
  frame: [
    [-74, 101, 13],
    [-74, 101, -13],
  ],
};

export const LIFTS: Record<string, Lift3D> = {
  'concentration-curl': concentration,
  'dumbbell-preacher-curl': preacherCurl,
  'hammer-preacher-curl': hammer,
  'incline-dumbbell-curl': inclineCurl,
};
