import { arm as armTo, sign, type Pose, type Side } from '../../body';
import { add, madd, norm, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { post, step } from './benches';
import { APART, cupped } from './cup';
import { AHEAD, aside, byPost, dumbbells, SIDE, travel } from './dumbbells';
import { atHead, atHip, atKnee, both, hands, hip, hipTag, knee, kneeTag } from './parts';

/** Legs with dumbbells: the goblet squat, lunges, a step-up and a calf raise. */

const kneeOf = { id: 'knee', at: knee, r: 11, tag: kneeTag } satisfies Partial<Lift3D['arcs'][number]>;
const SQUARE: Lift3D['more'] = [
  { id: 'square', label: 'Side on', yaw: 0, pitch: 4 },
  { id: 'front', label: 'Front', yaw: 90, pitch: 5 },
];
type Fault = Lift3D['faults'][string];
const backKnee = { at: (P) => [P.legs.L.knee], r: 10, view: SIDE } satisfies Fault;
const frontKnee = { at: (P) => [P.legs.R.knee], r: 10, arc: 'knee' } satisfies Fault;

/* ---------- goblet squat: one dumbbell on end against the chest ---------- */

const BEHIND = 2;
const held = cupped({ half: 15, r: 9, behind: BEHIND }, (P) => P.thorax.u);
const chest = { ...held, grip: { ...held.grip, curl: () => [0, 62] } satisfies Lift3D['grip'] };
/** how far ahead of the spine's line the dumbbell's middle is: the 3D chest is deeper than the flat one, cm */
const AWAY = 26.5;
/** The palms flat under the top plate, the fingers ahead and up round its edge, the elbows down. */
function goblet(P: Pose): Pose {
  const { f, u } = P.thorax;
  const top = madd(madd(P.neck, u, -12.5), f, AWAY + BEHIND);
  const arm = (s: Side) => {
    const k = sign(s);
    return armTo(P, s, { hand: add(top, [0, 0, APART * k]), handDir: add(f, [0, 0, -0.15 * k]), elbow: [0.2, -1, 0.1 * k], palm: u });
  };
  return { ...P, arms: { R: arm('R'), L: arm('L') } };
}
const gobletSquat: Lift3D = {
  ...chest,
  hold: goblet,
  open: { yaw: 36, pitch: 9 },
  travel: hands,
  arcs: [
    { id: 'knee', label: 'Knee', at: knee, r: 13, tag: kneeTag },
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
  ],
  marks: ['high', atKnee, atHip],
  faults: { heels: { at: (P) => both((s) => P.legs[s].heel), r: 7, view: SIDE } },
  plumb: { x: 3.5, top: 150 },
};

/* ---------- lunges ---------- */

const pair = dumbbells({ thumb: AHEAD, r: 6.5 });
const hang = (P: Pose) => pair.palms(aside(P, 30));
const lunge: Omit<Lift3D, 'arcs' | 'faults'> = {
  ...pair,
  hold: hang,
  one: 'R',
  open: { yaw: 30, pitch: 8 },
  more: SQUARE,
  travel,
  marks: [(P) => P.legs.L.knee, (P) => P.legs.R.ankle, atHead],
};
const reverse: Lift3D = {
  ...lunge,
  arcs: [{ ...kneeOf, label: 'Front knee' }],
  faults: {
    short: { at: (P) => [P.legs.L.ankle], r: 9, arc: 'knee', view: SIDE },
    heel: { at: (P) => [P.legs.R.heel], r: 8, view: SIDE },
  },
};
const block = dumbbells({ thumb: AHEAD, r: 6.5, on: (kit, g) => step(kit, g, [6, 9, 0], 44, 48) });
const deficit: Lift3D = {
  ...lunge,
  build: block.build,
  arcs: [
    { id: 'hip', label: 'Front hip', at: (P) => [P.neck, P.hip, P.legs.R.knee], r: 14, tag: hipTag },
    { ...kneeOf, label: 'Front knee' },
  ],
  faults: { upright: { at: (P) => [P.neck], r: 12, arc: 'hip', view: SIDE }, high: backKnee },
};
const walking: Lift3D = {
  ...lunge,
  arcs: [{ ...kneeOf, label: 'Lead knee' }],
  marks: [(P) => P.legs.L.knee, (P) => P.legs.R.toe, (P) => P.shoulder.R],
  faults: { short: { at: (P) => [P.legs.R.ankle], r: 9, arc: 'knee', view: SIDE }, high: backKnee },
};

const heavier = dumbbells({ thumb: AHEAD, half: 14, r: 7.5 });
const split: Lift3D = {
  ...lunge,
  ...heavier,
  hold: (P) => heavier.palms(aside(P, 31)),
  more: undefined,
  arcs: [{ ...kneeOf, label: 'Front knee' }],
  marks: [(P) => P.legs.L.heel, (P) => P.legs.L.knee, 'high'],
  faults: { half: { ...backKnee, arc: 'knee' }, cave: { ...frontKnee, view: { yaw: 78, pitch: 6 } } },
};

/* ---------- step-up ---------- */

const box = dumbbells({ thumb: AHEAD, r: 6.5, on: (kit, g) => step(kit, g, [12.5, 46, 0], 43, 46) });
const stepUp: Lift3D = {
  ...lunge,
  build: box.build,
  arcs: [{ ...kneeOf, label: 'Working knee' }],
  marks: [(P) => P.legs.R.toe, atHead, (P) => P.legs.L.heel],
  frame: [
    [34, 0, 23],
    [-9, 0, 23],
  ],
  faults: { push: { at: (P) => [P.legs.L.heel], r: 8, view: SIDE }, edge: { at: (P) => [P.legs.R.heel], r: 8, view: SIDE } },
};

/* ---------- single-leg calf raise ---------- */

const HOLD: V3 = [18, 134, -20];
const calves = byPost(
  dumbbells({
    thumb: AHEAD,
    sides: ['R'],
    half: 14,
    r: 7.5,
    on(kit, g) {
      // (under the ball of the foot, the heel off its back edge: the drawing has it under the heel)
      step(kit, g, [10, 12, 9], 32, 30);
      post(kit, g, [HOLD[0], 152, HOLD[2]], [34, 0]);
    },
  }),
  HOLD,
  [-0.3, -1, -0.4],
);
/** The toes flat on the step, however far the heel drops or rises. */
const flatToes = (P: Pose): Pose => {
  const { R } = P.legs;
  const ahead = norm([R.dir[0], 0, R.dir[2]]);
  return { ...P, legs: { ...P.legs, R: { ...R, toe: madd(madd(R.ball, R.up, 0.6), ahead, 6.5) } } };
};
const calfRaise: Lift3D = {
  ...calves,
  hold: (P) => calves.palms(flatToes(aside(P, 31, ['R']))),
  one: 'R',
  open: { yaw: 26, pitch: 7 },
  travel: (P) => P.legs.R.heel,
  arcs: [{ id: 'ankle', label: 'Ankle', at: (P) => [P.legs.R.knee, P.legs.R.ankle, P.legs.R.ball], r: 11, tag: (P) => add(P.legs.R.ankle, [19, 9, 6]) }],
  marks: [(P) => P.arms.L.h, 'low', (P) => P.legs.R.knee],
  faults: { short: { at: (P) => [P.legs.R.heel], r: 8, arc: 'ankle', view: SIDE }, bounce: { at: (P) => [P.legs.R.heel], r: 8, always: true, view: SIDE } },
};

export const LIFTS: Record<string, Lift3D> = {
  'goblet-squat': gobletSquat,
  'reverse-lunge': reverse,
  'deficit-reverse-lunge': deficit,
  'walking-lunge': walking,
  'split-squat': split,
  'step-up': stepUp,
  'single-leg-calf-raise': calfRaise,
};
