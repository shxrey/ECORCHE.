import { Group } from 'three';
import type { Pose } from '../../body';
import type { V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge, plant } from '../settle';
import { crossBench } from './benches';
import { carry, dipBars, dipBelt, lower, SIDE, still, toWrist } from './bodyweight';
import { atBack, atElbow, atHead, beside, both, elbowTag } from './parts';

/** Dips: between two bars, leaning forward or upright, and off the edge of a bench. */

/** (measured to the wrist, as the numbers under the picture are) */
const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: toWrist, r: 10, tag: elbowTag };
/** The hands held `z` cm out, where the bars are: the drawing's drift a little. */
const onBars = (P: Pose, z: number) => nudge(P, [0, 0, z - P.arms.R.h[2]]);
const shoulders = { at: (P: Pose) => both((s) => P.shoulder[s]), r: 10 };

/* ---------- weighted chest dip ---------- */

/** (in "Shoulders rolling up" it's the body that drops: the shoulders themselves stay, so their rings always show) */
const chest: Lift3D = {
  open: { yaw: 38, pitch: 7 },
  grip: { bar: [1, 0, 0] },
  hold: (P) => onBars(P, 27),
  build(kit, set) {
    const g = new Group();
    dipBars(kit, g, 122, 27, -54);
    set.add(g);
    kit.weld(g, false);
    return { update: dipBelt(kit, set, { ahead: 17, down: 33 }) };
  },
  travel: beside(27, (P) => P.neck),
  arcs: [elbows],
  marks: [atHead, 'low', 'high'],
  faults: { shallow: { ...shoulders, arc: 'elbow', view: SIDE }, shrug: { ...shoulders, view: SIDE, always: true } },
};

/* ---------- triceps dip ---------- */

/** the drawing's toes brush the floor at the bottom: the whole lift is this much higher */
const HIGHER = 8;
const triceps: Lift3D = {
  open: { yaw: -28, pitch: 7 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: { bar: [1, 0, 0] },
  hold: (P) => carry(P, [0, HIGHER, 0]),
  build: still((kit, g) => dipBars(kit, g, 104 + HIGHER, 26, 46)),
  travel: beside(27, (P) => P.neck),
  arcs: [elbows],
  marks: [atBack, 'high', 'low'],
  faults: { dive: { ...shoulders, view: SIDE }, short: { ...shoulders, arc: 'elbow', view: SIDE } },
};

/* ---------- bench dip ---------- */

const TOP = 46;
/** the ankles, which the body swings over */
const HEELS: V3 = [65, 9, 0];
/** the near edge of the bench, just behind the back */
const EDGE = -17;
const FORWARD: V3 = [1, 0, 0];
const bench: Lift3D = {
  open: { yaw: 30, pitch: 10 },
  grip: { open: { R: { fingers: FORWARD }, L: { fingers: FORWARD } } },
  hold(P) {
    const Q = lower(P, HEELS, 3, [69, 107]);
    return plant(nudge(Q, [-21 - Q.arms.R.h[0], 0, 19 - Q.arms.R.h[2]]), { surface: TOP, fingers: FORWARD });
  },
  build: still((kit, g) => crossBench(kit, g, EDGE - 16, TOP, { deep: 32 })),
  travel: beside(27, (P) => P.hip),
  arcs: [elbows],
  marks: ['low', 'high', atElbow],
  faults: {
    away: { at: (P) => [P.hip], r: 13, view: SIDE },
    short: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: SIDE },
  },
  frame: [[-46, 40, 30]],
};

export const LIFTS: Record<string, Lift3D> = {
  'weighted-chest-dip': chest,
  'triceps-dip': triceps,
  'bench-dip': bench,
};
