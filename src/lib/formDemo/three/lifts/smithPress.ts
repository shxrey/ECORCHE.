import type { Lift3D } from '../lift';
import { madd, mix3, type V3 } from '../../math';
import { flatBench, incline as inclineBench, upright } from './benches';
import { atBack, beside, both, elbow, elbowTag, hands } from './parts';
import { ends, moved, smith } from './smith';

/** Presses on the Smith machine: on a flat bench, up a slope, and sitting. */

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag };
const SIDE = { yaw: 8, pitch: 6 };

const half = { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
/** the bench is in the wrong place, and the bar comes down on the throat */
const atNeck = { at: (P) => [madd(mix3(P.neck, P.neckTop, 0.5), P.thorax.f, 8)], r: 9, view: { yaw: 64, pitch: 46 } } satisfies Lift3D['faults'][string];

/* ---------- flat ---------- */

const flatSet = smith({ low: 68.3, bench: (kit, g) => flatBench(kit, g, 41) });
const flat: Lift3D = {
  open: { yaw: 28, pitch: 15 },
  grip: { bar: [0, 0, 1] },
  // the bench is 13 cm too far down, not the rails too far up
  hold: (P, { mode }) => (mode === 'high' ? moved(P, 12.93) : P),
  ...flatSet,
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [(P) => madd(P.head, P.headF.u, 11), 'low', 'high'],
  faults: { high: atNeck, half },
  frame: [
    [-82, 30, 0],
    [-66, 2, 23],
    [-66, 2, -23],
  ],
  wide: ends(-44, 70, 105),
};

/* ---------- incline ---------- */

const slopeSet = smith({ low: 90.5, bench: (kit, g) => inclineBench(kit, g, -30) });
const incline: Lift3D = {
  open: { yaw: 30, pitch: 11 },
  grip: { bar: [0, 0, 1] },
  hold: (P, { mode }) => (mode === 'high' ? moved(P, 8.66) : P),
  ...slopeSet,
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [atBack, 'low', 'high'],
  faults: { high: atNeck, half },
  frame: [
    [-78, 86, 0],
    [-66, 2, 20],
    [-66, 2, -20],
  ],
  wide: ends(-33, 90, 129),
};

/* ---------- sitting up, overhead ---------- */

const seatedSet = smith({ low: 112.4, bench: (kit, g) => upright(kit, g) });
const seated: Lift3D = {
  open: { yaw: 40, pitch: 8 },
  grip: { bar: [0, 0, 1] },
  // the bench is 14 cm too far back
  hold: (P, { mode }) => (mode === 'far' ? moved(P, -14) : P),
  ...seatedSet,
  travel: beside(40),
  arcs: [elbows],
  marks: [atBack, 'high', 'low'],
  faults: { far: { at: (P) => [P.head], r: 13, view: SIDE }, half },
  frame: [-30, 30].map((z): V3 => [11, 170, z]),
  wide: ends(11, 112, 160),
};

export const LIFTS: Record<string, Lift3D> = {
  'smith-machine-bench-press': flat,
  'smith-incline-press': incline,
  'smith-shoulder-press': seated,
};
