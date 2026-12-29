import { trunk, type Arm, type Pose, type Side } from '../../body';
import { add, DEG, mix, mul, solve, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { flatBench, incline, upright } from './benches';
import { dumbbells, eachElbow, eachHand, elbows, FRONT, IN, SIDE, travel } from './dumbbells';
import { atBack, atElbow, atHead } from './parts';

/** Presses with a pair of dumbbells: lying flat, up two slopes, and sitting. */

const half = { ...eachHand, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
const clack = { ...eachHand, view: FRONT } satisfies Lift3D['faults'][string];
/** from above and in front, where the elbows' way out from the ribs shows */
const flare = { ...eachElbow, view: { yaw: 64, pitch: 46 } } satisfies Lift3D['faults'][string];

/* ---------- lying ---------- */

const flat = dumbbells({ thumb: IN, on: (kit, g) => flatBench(kit, g, 41) });
const bench: Lift3D = {
  ...flat,
  hold: flat.palms,
  open: { yaw: 32, pitch: 16 },
  travel,
  arcs: elbows,
  marks: [atHead, 'low', 'high'],
  faults: { half, flare },
  frame: [
    [-60, 72, 53],
    [-82, 30, 0],
    [-66, 2, 23],
    [-66, 2, -23],
  ],
};

const sloped = dumbbells({ thumb: IN, on: (kit, g) => incline(kit, g, -30) });
const inclined: Lift3D = {
  ...sloped,
  hold: sloped.palms,
  open: { yaw: 34, pitch: 12 },
  travel,
  arcs: elbows,
  marks: [atBack, 'low', 'high'],
  faults: { clack, half, flare },
  frame: [
    [-85, 79, 12],
    [-85, 79, -12],
    [-66, 2, 20],
    [-66, 2, -20],
  ],
};

const low = dumbbells({ thumb: IN, on: (kit, g) => incline(kit, g, -15, -88, 54) });
const lowIncline: Lift3D = {
  ...low,
  bend: true,
  hold: low.palms,
  open: { yaw: 34, pitch: 12 },
  more: [
    { id: 'side', label: 'Side', yaw: 0, pitch: 3 },
    { id: 'front', label: 'Front', yaw: 90, pitch: 6 },
  ],
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { fault: half, forward: { ...eachHand, view: SIDE } },
  frame: [
    [-94, 63, 14],
    [-94, 63, -14],
    [-66, 2, 20],
    [-66, 2, -20],
  ],
};

/* ---------- sitting ---------- */

/** the back's own lean against the pad, degrees, and where that puts the base of the neck */
const SITS = 6;
const ON_PAD = -11.5;
/** The shoulders against the bench's pad and the lower back arched off it, the chest turned up by so many degrees. */
function archedOnPad(P: Pose, chest: number): Pose {
  const sat = (lean: number) => trunk({ hip: P.hip, lean, thoracic: -chest - lean });
  const t = sat(solve((lean) => sat(lean).neck[0] - ON_PAD, -20, 30));
  const by = sub(t.neck, P.neck);
  const at = (p: V3) => add(p, by);
  const arm = (s: Side): Arm => {
    const A = P.arms[s];
    return { ...A, s: at(A.s), e: at(A.e), w: at(A.w), h: at(A.h) };
  };
  return { ...P, ...t, neckTop: at(P.neckTop), head: at(P.head), headF: P.headF, arms: { R: arm('R'), L: arm('L') } };
}
const arch = { at: (P) => [P.waist], r: 12, view: SIDE } satisfies Lift3D['faults'][string];
const over = dumbbells({ thumb: IN, on: (kit, g) => upright(kit, g) });
const shoulder: Lift3D = {
  ...over,
  bend: true,
  // (the drawing's back arches by less than 2 cm, too little to see)
  hold: (P, { p, mode }) => over.palms(mode === 'arch' ? archedOnPad(P, 15 + 7 * p) : P),
  open: { yaw: 40, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atBack, 'low', 'high'],
  faults: { clack, arch, half },
};

const turning = dumbbells({ on: (kit, g) => upright(kit, g, -84) });
const arnold: Lift3D = {
  ...turning,
  // (the fists start clear of the chin, and the drawing's "Leaning back" tips the lifter back through the bench)
  hold: (P, { mode }) => {
    const back = Math.atan2(-P.thorax.u[0], P.thorax.u[1]) / DEG;
    const Q = mode === 'arch' && back > SITS ? archedOnPad(P, mix(SITS, back, 0.7)) : P;
    return turning.palms(nudge(Q, mul([4, 0, 2.5], sstep(135, 112, Q.arms.R.h[1]))));
  },
  open: { yaw: 52, pitch: 8 },
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { half, arch },
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-bench-press': bench,
  'incline-db-press': inclined,
  'low-incline-dumbbell-press': lowIncline,
  'db-shoulder-press': shoulder,
  'arnold-press': arnold,
};
