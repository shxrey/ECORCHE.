import type { Pose } from '../../body';
import { add, madd, mix3, sstep, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { crossBench, step } from './benches';
import { toesOn } from './machines';
import { atHead, atHip, beside, both, elbow, elbowTag, hands, hip, hipTag, knee, kneeTag, lowBack, type Mark } from './parts';
import { ends, moved, smith } from './smith';

/** The rest of the Smith machine's lifts: a squat, a hinge, a hip thrust and a calf raise, and a shrug. */

const SIDE = { yaw: 8, pitch: 5 };
const kneeArc: Lift3D['arcs'][number] = { id: 'knee', label: 'Knee', at: knee, r: 12, tag: kneeTag };
const hipArc: Lift3D['arcs'][number] = { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag };
const feet = { at: (P: Pose) => both((s) => P.legs[s].ball), r: 9, view: SIDE } satisfies Lift3D['faults'][string];

/** The bar brought `by` cm forward onto the back of the 3D neck and shoulders. It has to stay on its rails, so as the trunk tips it also comes down a little, to keep the same touch. */
const ontoBack = (P: Pose, by: number): Pose => nudge(P, [by, (by * P.thorax.f[1]) / (1 + P.thorax.f[0]), 0]);
/** The bar on rails `x` cm along the floor, hung from arms as straight as they were. */
const hungAt = (P: Pose, x: number): Pose => {
  const [[hx, hy], [sx, sy]] = [hands(P), P.shoulder.R];
  return nudge(P, [x - hx, sy - hy - Math.sqrt((hx - sx) ** 2 + (hy - sy) ** 2 - (x - sx) ** 2), 0]);
};

/* ---------- squat ---------- */

const squat: Lift3D = {
  open: { yaw: 32, pitch: 8 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  grip: { bar: [0, 0, 1] },
  hold: (P) => ontoBack(P, 3.6),
  ...smith({ low: 85.7, r: 16 }),
  travel: beside(50),
  arcs: [kneeArc, hipArc],
  marks: ['low', 'high', (P, _l, _h, s) => mix3(P.arms[s].h, hands(P), 0.42)],
  faults: {
    high: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'knee', view: SIDE },
    fold: { at: (P) => [P.neck], r: 11, arc: 'hip', view: SIDE },
  },
  wide: ends(-10, 95, 143),
};

/* ---------- Romanian deadlift ---------- */

const rdl: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  grip: { bar: [0, 0, 1] },
  ...smith({ low: 39.3 }),
  travel: beside(36),
  arcs: [hipArc, kneeArc],
  marks: [atHip, 'high', (P, _l, _h, s) => P.legs[s].toe],
  faults: { away: feet, short: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE } },
  wide: ends(11, 43, 82),
};

/* ---------- hip thrust ---------- */

/** a bench across the lifter, its near edge under the shoulder blades */
const EDGE: V3 = [-44, 45.5, 0];
const thrust: Lift3D = {
  open: { yaw: 27, pitch: 10 },
  grip: { bar: [0, 0, 1] },
  // at the bottom the thighs come up to meet the bar: on rails, up is the only way it can go
  hold: (P) => nudge(P, [-1.5, 4.4 * (1 - sstep(23, 40, P.hip[1])) - 0.6, 0]),
  ...smith({
    low: 39.4,
    posts: 1,
    fit: (kit, g) => void kit.rod([0, 0, -21], [0, 0, 21], 4.2, kit.pad, g, 28),
    bench: (kit, g) => crossBench(kit, g, EDGE[0] - 15, EDGE[1]),
  }),
  travel: beside(44),
  // (measured as the readout under the picture measures it, so the two agree)
  arcs: [{ ...hipArc, at: (P, s) => [P.neck, P.hip, P.legs[s].knee], r: 13 }],
  marks: ['low', 'high', atHead],
  faults: {
    arch: { at: (P) => [lowBack(P)], r: 11, view: SIDE },
    short: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'hip', view: SIDE },
  },
  frame: [[-80, 30, 0], [-74, 46, 40]],
  wide: ends(4, 39, 72),
};

/* ---------- calf raise ---------- */

const atHeel: Mark = (P, _l, _h, s) => madd(P.legs[s].heel, P.legs[s].dir, -5);
const atCalf: Mark = (P, _l, _h, s) => madd(mix3(P.legs[s].knee, P.legs[s].ankle, 0.24), P.legs[s].ant, -10);
const calves: Lift3D = {
  open: { yaw: -30, pitch: 7 },
  more: [{ id: 'side', label: 'Side', yaw: 6, pitch: 5 }],
  grip: { bar: [0, 0, 1] },
  hold: (P) => toesOn(ontoBack(P, 2.2), [1, 0, 0]),
  ...smith({ low: 146.2, bench: (kit, g) => step(kit, g, [15, 14, 0], 34, 56) }),
  travel: (P) => P.legs.R.heel,
  arcs: [{ id: 'ankle', label: 'Ankle', at: (P, s) => [P.legs[s].knee, P.legs[s].ankle, P.legs[s].ball], r: 11, tag: (P, s) => add(P.legs[s].ankle, [21, 15, 0]) }],
  marks: [atHeel, atCalf, atHead],
  faults: {
    stretch: { at: (P) => both((s) => P.legs[s].heel), r: 8, arc: 'ankle', view: SIDE },
    knees: { at: (P) => both((s) => P.legs[s].knee), r: 10, view: SIDE },
  },
  wide: ends(-20, 153, 165),
};

/* ---------- shrug ---------- */

/** the rails, just in front of the thighs */
const FRONT = 13.6;
const shrug: Lift3D = {
  open: { yaw: 48, pitch: 8 },
  grip: { bar: [0, 0, 1] },
  hold: (P, { mode }) => (mode === 'far' ? moved(P, FRONT - hands(P)[0]) : hungAt(P, FRONT)),
  ...smith({ low: 79.2 }),
  travel: beside(38),
  arcs: [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }],
  marks: [atHead, (P, _l, _h, s) => P.shoulder[s], 'low'],
  faults: { far: feet, short: { at: (P) => both((s) => P.shoulder[s]), r: 9 } },
  wide: ends(FRONT, 79, 90),
};

export const LIFTS: Record<string, Lift3D> = {
  'smith-machine-squat': squat,
  'smith-rdl': rdl,
  'smith-hip-thrust': thrust,
  'smith-calf-raise': calves,
  'smith-shrug': shrug,
};
