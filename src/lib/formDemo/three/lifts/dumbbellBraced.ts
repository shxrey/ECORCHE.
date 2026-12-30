import { Group } from 'three';
import { arm as armTo, swingPose, type Pose, type Side } from '../../body';
import { add, mix3, neg, norm, rot, smooth, sstep, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge, plant } from '../settle';
import { crossBench, flatBench, seat } from './benches';
import { dumbbells, eachHand, elbows, FRONT, IN, OUT, SIDE, travel } from './dumbbells';
import { atBack, atElbow, atHead, both, knee, kneeTag } from './parts';

/** Dumbbells with a hand, a foot or the forearms on something: a row, a kickback, a split squat and wrist curls. */

const RIGHT: readonly Side[] = ['R'];

/* ---------- one hand and one knee on a bench ---------- */

const TOP = 43.5;
const beside = (kit: Kit, g: Group) => {
  const b = new Group();
  b.position.z = -12;
  flatBench(kit, b, TOP, { from: -58, to: 58 });
  g.add(b);
};
/** the free hand flat on the bench */
const leaning = (P: Pose) => plant(P, { sides: ['L'], surface: TOP, fingers: [1, 0, 0] });
const one = dumbbells({ sides: RIGHT, on: beside });
const grip: Lift3D['grip'] = { ...one.grip, open: { L: { fingers: [1, 0, 0] } } };
const strays = { at: (P) => [P.arms.R.e], r: 8 } satisfies Lift3D['faults'][string];
/** "Elbow flared": the upper arm out to the side with the dumbbell under the elbow. (The drawing's comes up into the shoulder, the elbow bent to 19°.) */
const flared = (P: Pose, p: number): Pose => {
  const A = P.arms.R;
  const hand = mix3(add(A.h, [0, 0, 4]), [35, 79, 35], smooth(p));
  const elbow = mix3([-0.6, 0.2, 1], [0, 0.35, 1], smooth(p));
  return { ...P, arms: { ...P.arms, R: armTo(P, 'R', { hand, elbow, crease: neg(elbow), palm: A.palm }) } };
};
const row: Lift3D = {
  ...one,
  grip,
  hold: (P, { p, mode }) => one.palms(mode === 'flare' ? flared(leaning(P), p) : nudge(leaning(P), mix3([0, 0, 3], [-1, -7, 6], sstep(42, 88, P.arms.R.h[1])), RIGHT)),
  one: 'R',
  open: { yaw: 28, pitch: 12 },
  travel,
  arcs: elbows,
  marks: [atBack, 'high', 'low'],
  faults: { short: { at: (P) => [P.arms.R.h], r: 8, arc: 'elbow', view: SIDE }, flare: { ...strays, view: FRONT } },
};
const kickback: Lift3D = {
  ...one,
  grip,
  // (the forearm swings past the outside of the thigh)
  hold: (P) => one.palms(nudge(leaning(P), [0, 0, 8], RIGHT)),
  one: 'R',
  open: { yaw: 24, pitch: 10 },
  travel,
  arcs: elbows,
  marks: [atElbow, 'high', 'low'],
  faults: { drop: { ...strays, view: SIDE }, short: { at: (P) => [P.arms.R.h], r: 8, arc: 'elbow', view: SIDE } },
};

/* ---------- the back foot on a bench ---------- */

/** the pad's top, cm */
const REST = 45;
const pair = dumbbells({ on: (kit, g) => crossBench(kit, g, -73.5, REST, { wide: 96 }) });
/** how far the back foot tips down, degrees */
const LAID = 27;
/** The top of the back foot laid along the pad: the drawing's rests on its ankle, the toes in the air. */
function laid(P: Pose): Pose {
  const { L } = P.legs;
  const turn = (v: V3) => rot(v, [0, 0, 1], LAID);
  const at = (p: V3) => add(L.ankle, turn(sub(p, L.ankle)));
  return { ...P, legs: { ...P.legs, L: { ...L, dir: turn(L.dir), up: turn(L.up), heel: at(L.heel), ball: at(L.ball), toe: at(L.toe) } } };
}
const split: Lift3D = {
  ...pair,
  hold: (P) => pair.palms(nudge(laid(P), [0, 0, 5])),
  one: 'R',
  open: { yaw: 32, pitch: 9 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 6 }],
  travel,
  arcs: [{ id: 'knee', label: 'Front knee', at: knee, r: 11, tag: kneeTag }],
  marks: [atHead, 'low', 'high'],
  faults: {
    close: { at: (P) => [P.legs.R.knee], r: 10, arc: 'knee', view: SIDE },
    half: { at: (P) => [P.legs.L.knee], r: 10, arc: 'knee', view: SIDE },
  },
};

/* ---------- wrist curls ---------- */

/** what a close-up of the forearms and hands has to hold */
const close = (x0: number, x1: number, y0: number, y1: number): V3[] => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [-26, 26].map((z): V3 => [x, y, z])));
const wristFaults = (lift: string): Lift3D['faults'] => ({
  [lift]: { at: (P) => both((s) => P.arms[s].w), r: 7, view: { yaw: 40, pitch: 12 } },
  short: { ...eachHand, r: 6 },
});

/**
 * Along the tops of the thighs: they're thicker in 3D, so the shoulders come
 * up a little and the forearms with them, as level as they were drawn.
 */
function onThighs(P: Pose): Pose {
  const Q: Pose = { ...swingPose(P, P.hip, [0, 0, 1], 8), legs: P.legs };
  const arm = (s: Side) => {
    const A = P.arms[s];
    return armTo(Q, s, { hand: add(A.h, [2, 5, s === 'R' ? -5 : 5]), handDir: norm(sub(A.h, A.w)), elbow: [-1, 0, 0], palm: A.palm });
  };
  return { ...Q, arms: { R: arm('R'), L: arm('L') } };
}
const small = { half: 10.5, r: 5 };
const up = dumbbells({ ...small, thumb: OUT, on: (kit, g) => seat(kit, g, [-2, 42, 0], 40, -26) });
const wristCurl: Lift3D = {
  ...up,
  hold: (P) => up.palms(onThighs(P)),
  open: { yaw: 52, pitch: 26 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 12 }],
  travel,
  arcs: [],
  marks: [atElbow, 'high', 'low'],
  faults: wristFaults('elbows'),
  fit: close(18, 68, 42, 84),
};
const down = dumbbells({
  ...small,
  thumb: IN,
  // the forearms' own pad stands between the knees
  on(kit, g) {
    seat(kit, g, [-2, 43, 0], 40, -26);
    kit.padAt([41, 57, 0], 28, 29, 5, g);
    kit.beam([41, 1, 0], [41, 51, 0], 6, 6, kit.frame, g);
    kit.beam([8, 3, 0], [54, 3, 0], 6, 6, kit.frame, g);
    kit.beam([54, 3, -14], [54, 3, 14], 6, 5, kit.frame, g);
  },
});
const wristExtension: Lift3D = {
  ...down,
  hold: (P) => down.palms(nudge(P, [0, 0, -5.5])),
  open: { yaw: 52, pitch: 24 },
  more: [
    { id: 'side', label: 'Side', yaw: 0, pitch: 6 },
    { id: 'front', label: 'Front', yaw: 90, pitch: 12 },
  ],
  travel,
  arcs: [],
  marks: [atElbow, 'high', 'low'],
  faults: wristFaults('lift'),
  fit: close(22, 74, 44, 86),
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-row': row,
  'dumbbell-kickback': kickback,
  'bulgarian-split-squat': split,
  'dumbbell-wrist-curl': wristCurl,
  'dumbbell-wrist-extension': wristExtension,
};
