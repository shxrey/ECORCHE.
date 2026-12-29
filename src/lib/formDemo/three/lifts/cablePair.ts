import { arm as armTo, type Pose, type Side } from '../../body';
import { add, clamp, dist, madd, mix3, neg, norm, sstep, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { backPad, seat } from './benches';
import { handles } from './handles';
import { atElbow, atHead, atHip, atKnee, both, elbow, elbowTag } from './parts';

/** Two columns facing each other, a handle from each: flyes, presses, raises, a shrug and a curl. */

const SIDE = { yaw: 8, pitch: 5 };
const FRONT = { yaw: 84, pitch: 6 };
const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
const eachElbow = { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: FRONT } satisfies Lift3D['faults'][string];
const eachHand = { at: (P) => both((s) => P.arms[s].h), r: 8, view: FRONT } satisfies Lift3D['faults'][string];
const eachShoulder = { at: (P) => both((s) => P.shoulder[s]), r: 9, view: FRONT } satisfies Lift3D['faults'][string];

const FORWARD: V3 = [1, 0, 0];
const UP: V3 = [0, 1, 0];
/** From one direction to another as a hand goes from one height to another. */
const between = (from: V3, to: V3, low: number, high: number) => (P: Pose, s: Side): V3 => norm(mix3(from, to, clamp((P.arms[s].h[1] - low) / (high - low), 0, 1)));

/** the right hand's path, as the arms open and close */
const travel = (P: Pose): V3 => P.arms.R.h;

/**
 * Each hand 0.8 cm farther from its shoulder: the drawing holds these elbows
 * at 134°, and its own number calls anything under 135° a mistake. `rise`
 * takes the right hand up and the left one down, as far from the shoulder.
 */
const softer = (P: Pose, rise = 0): Pose => {
  const by = (s: Side): V3 => {
    const A = P.arms[s];
    const to = add(sub(A.h, A.s), [0, s === 'R' ? rise : -rise, 0]);
    const [x, y, z] = sub(madd(A.s, norm(to), dist(A.h, A.s) + 0.8), A.h);
    return [x, y, s === 'R' ? z : -z];
  };
  return nudge(nudge(P, by('R'), ['R']), by('L'), ['L']);
};

/* ---------- standing flyes ---------- */

const CROSSED = handles({ column: { x: -12, z: 124, y: 192, reach: 22, yaw: -90, swivel: true }, thumb: () => FORWARD });
const crossover: Lift3D = {
  ...CROSSED,
  hold: (P) => CROSSED.hold(softer(P)),
  open: { yaw: 62, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atHip, 'low', 'high'],
  faults: { press: eachElbow, short: eachHand, lean: { at: (P) => [P.neck], r: 11, view: SIDE } },
};
const highLow: Lift3D = {
  ...handles({ column: { x: -30, z: 124, y: 200, reach: 22, yaw: -90, swivel: true }, thumb: between(FORWARD, [0.4, 1, 0], 90, 150) }),
  open: { yaw: 62, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atHip, 'high', 'low'],
  faults: { bent: eachElbow, short: eachHand },
};
const RISING = handles({ column: { x: -52, z: 116, y: 13, reach: 22, yaw: -90, swivel: true }, thumb: () => [0.35, 0.4, 1] });
/** Elbows that point back while the hands are behind the hips, where the drawing's bend the wrong way. */
const elbowsBack = (P: Pose): Pose => {
  const arm = (s: Side) => {
    const A = P.arms[s];
    const k = s === 'R' ? 1 : -1;
    const by = 1 - sstep(-14, 34, A.h[0]);
    const pole = mix3([0, -1, 0.7 * k], [-1, 0, 0.35 * k], by);
    return armTo(P, s, { hand: A.h, elbow: pole, palm: A.palm, crease: neg(pole) });
  };
  return { ...P, arms: { R: arm('R'), L: arm('L') } };
};
const lowHigh: Lift3D = {
  ...RISING,
  hold: (P) => RISING.hold(elbowsBack(P)),
  open: { yaw: 58, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atKnee, 'high', 'low'],
  faults: { bent: { ...eachElbow, view: SIDE }, short: { ...eachHand, view: SIDE } },
};

/* ---------- on an incline bench ---------- */

const bench = (tip: number, from: number) => (kit: Kit, g: Parameters<typeof seat>[1]) => {
  const at = backPad(kit, g, [0, 50, 0], tip, from, -6, 11.4);
  seat(kit, g, [8, 39, 0], 33, -62, at(-58, -21.4));
};
const HUG = handles({ column: { x: -42, z: 128, y: 40, reach: 22, yaw: -90, swivel: true }, thumb: (P) => add(madd(P.thorax.u, P.thorax.f, 0.6), [0, 0, -0.35]), on: bench(-15, -92) });
const fly: Lift3D = {
  ...HUG,
  hold: (P) => HUG.hold(softer(P)),
  open: { yaw: 50, pitch: 20 },
  travel,
  arcs: elbows,
  marks: [atHead, 'low', 'high'],
  faults: { press: eachElbow, short: eachHand, bounce: { at: (P) => both((s) => P.arms[s].h), r: 8, always: true } },
};
const press: Lift3D = {
  ...handles({ column: { x: -26, z: 98, y: 20, reach: 22, yaw: -90, swivel: true }, thumb: () => [0, 0, -1], on: bench(-35, -84) }),
  open: { yaw: 34, pitch: 12 },
  travel,
  arcs: elbows,
  marks: [atHead, 'low', 'high'],
  faults: {
    rest: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: SIDE },
    half: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE },
    flare: { at: (P) => both((s) => P.arms[s].e), r: 8, view: { yaw: 70, pitch: 30 } },
  },
};

/* ---------- a standing press ---------- */

const chest: Lift3D = {
  ...handles({ column: { x: -54, z: 104, y: 133, reach: 22, yaw: -90, swivel: true }, thumb: () => UP }),
  open: { yaw: 48, pitch: 10 },
  travel,
  arcs: elbows,
  marks: [atHip, 'high', 'low'],
  faults: { fault: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE }, wide: { ...eachHand, view: { yaw: 72, pitch: 30 } } },
};

/* ---------- crossed cables: each hand holds the far column's ---------- */

const SWEEP = handles({ column: { x: 40, z: -122, y: 12, reach: 22, yaw: 90, swivel: true }, thumb: between(FORWARD, UP, 90, 160) });
const yRaise: Lift3D = {
  ...SWEEP,
  // (the wrists cross a little farther apart, one in front of the other)
  hold: (P) => SWEEP.hold(nudge(P, [1.4, 0, 0], ['R'])),
  open: { yaw: 66, pitch: 7 },
  travel,
  arcs: [{ id: 'lift', label: 'Arm lift', at: (P, s) => [madd(P.arms[s].s, UP, -30), P.arms[s].s, P.arms[s].e], r: 17, tag: (P, s) => add(P.arms[s].s, [0, -24, s === 'R' ? 16 : -16]) }],
  marks: ['low', 'high', atElbow],
  faults: { fault: { ...eachHand, arc: 'lift' }, uncross: eachHand },
};
/** The crossed arms pass one over the other, not through each other. */
const overUnder = (P: Pose): Pose => softer(P, 5 * (1 - sstep(4, 34, P.arms.R.h[2])));
/** palms facing each other with the arms crossed in front, and down once they're out to the sides */
const REVERSE = handles({
  column: { x: 78, z: -102, y: 134, reach: 22, yaw: 90, swivel: true },
  thumb: (P, s) => norm(mix3(UP, FORWARD, sstep(25, 74, Math.abs(P.arms[s].h[2])))),
});
const reverse: Lift3D = {
  ...REVERSE,
  hold: (P) => REVERSE.hold(overUnder(P)),
  open: { yaw: -40, pitch: 16 },
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { squeeze: eachElbow, bent: eachElbow, shrug: eachShoulder },
};

/* ---------- a shrug and a curl ---------- */

const shrug: Lift3D = {
  ...handles({ column: { x: 0, z: 94, y: 12, reach: 22, yaw: -90, swivel: true }, thumb: () => FORWARD }),
  open: { yaw: 56, pitch: 8 },
  travel: (P) => add(P.arms.R.h, [0, 0, 9]),
  arcs: elbows,
  marks: [atHip, (P, _l, _h, s) => P.shoulder[s], 'low'],
  faults: { fault: { ...eachHand, arc: 'elbow', view: SIDE }, uneven: { at: (P) => [P.shoulder.R], r: 9, view: FRONT } },
};
const curl: Lift3D = {
  ...handles({ column: { x: 4, z: 142, y: 178, reach: 22, yaw: -90, swivel: true }, thumb: () => [-1, 0, 0] }),
  bend: true,
  open: { yaw: 70, pitch: 7 },
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { drop: { ...eachElbow, arc: undefined }, short: { ...eachHand, arc: 'elbow' } },
};

export const LIFTS: Record<string, Lift3D> = {
  'cable-crossover': crossover,
  'high-to-low-cable-fly': highLow,
  'low-to-high-cable-fly': lowHigh,
  'incline-cable-fly': fly,
  'cable-chest-press': chest,
  'cable-incline-press': press,
  'cable-y-raise': yRaise,
  'reverse-cable-crossover': reverse,
  'cable-shrug': shrug,
  'overhead-cable-curl': curl,
};
