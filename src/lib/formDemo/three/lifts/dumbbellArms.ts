import type { Pose, Side } from '../../body';
import { sstep } from '../../math';
import type { Lift3D } from '../lift';
import { aside, dumbbells, eachElbow, eachHand, elbows, forward, OUT, SIDE, travel } from './dumbbells';
import { atElbow, atHead } from './parts';

/** Curls standing up, with a dumbbell in each hand: together, or one arm after the other. */

const VIEWS: Lift3D['more'] = [
  { id: 'side', label: 'Side', yaw: 0, pitch: 4 },
  { id: 'front', label: 'Front', yaw: 90, pitch: 5 },
];
/** 1 with a hand hanging, 0 once it's on its way up */
const low = (P: Pose, s: Side) => 1 - sstep(84, 106, P.arms[s].h[1]);
/** in front of the thighs: `more` degrees farther while they hang */
const ahead = (P: Pose, more = 0): Pose => forward(P, (s) => 5 + more * low(P, s));

/* ---------- one arm, then the other ---------- */

/** the arm that's working, by whatever shows it */
const busy = (by: (s: Side) => number): Side => (by('R') >= by('L') ? 'R' : 'L');
const higher = { at: (P) => [P.arms[busy((s) => P.arms[s].h[1])].h], r: 8, arc: 'elbow' } satisfies Lift3D['faults'][string];

const supine = dumbbells({ thumb: OUT, half: 12 });
const curl: Lift3D = {
  ...supine,
  hold: (P) => supine.palms(ahead(P)),
  one: 'R',
  turns: true,
  open: { yaw: 42, pitch: 7 },
  more: VIEWS,
  travel,
  arcs: [{ ...elbows[0], label: 'Right elbow' }],
  marks: ['low', 'high', atElbow],
  faults: {
    drift: { at: (P) => [P.arms[busy((s) => P.arms[s].e[0])].e], r: 8, view: SIDE },
    short: { at: (P) => [P.arms.R.h], r: 8, arc: 'elbow', view: SIDE },
  },
};

const neutral = dumbbells({ half: 10.5, r: 6 });
const cross: Lift3D = {
  ...neutral,
  // (the arm that's crossing goes where the demo has it)
  hold: (P) => aside(aside(P, 31 * low(P, 'R'), ['R']), 31 * low(P, 'L'), ['L']),
  one: 'R',
  turns: true,
  across: true,
  open: { yaw: 58, pitch: 8 },
  // (the demo's own “Front” is seen from the lifter's right)
  more: [VIEWS[0], { id: 'square', label: 'Straight on', yaw: 90, pitch: 5 }],
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { straight: { ...higher, arc: undefined, view: { yaw: 82, pitch: 8 } }, half: higher },
};

/* ---------- both together ---------- */

const hammers = dumbbells({ half: 13.5, r: 7 });
const hammer: Lift3D = {
  ...hammers,
  hold: (P) => aside(P, 32),
  open: { yaw: 34, pitch: 7 },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', atElbow],
  faults: { swing: { at: (P) => [P.neck], r: 12, view: SIDE }, elbow: { ...eachElbow, view: SIDE } },
};

/** (its palms roll over at the top and back at the bottom, as the demo has them) */
const rolling = dumbbells({ half: 12, r: 6.8 });
const zottman: Lift3D = {
  ...rolling,
  // (far enough out and ahead for the handles to turn over clear of the thighs)
  hold: (P) => aside(ahead(P, 4), 35),
  open: { yaw: 44, pitch: 8 },
  more: VIEWS,
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { short: { ...eachHand, arc: 'elbow', view: SIDE }, swing: { ...eachElbow, view: SIDE } },
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-curl': curl,
  'hammer-curl': hammer,
  'cross-body-hammer-curl': cross,
  'zottman-curl': zottman,
};
