import { Group, type Object3D } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { across, cross, mul, norm, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { flatBench, preacher as preacherBench, seat } from './benches';
import { clear, offPad } from './clear';
import { atBack, atElbow, atHead, bar, beside, both, elbow, elbowTag, hands } from './parts';

/** Curls and triceps work with an EZ bar: bent so the hands turn part of the way in. */

/** how far each slanted grip runs from its middle (along the bar), and rises */
const LONG = 5.2;
const RISE = 2.2;

/** which way the palms face: at the bottom of a curl, forward (under the bar) or back (over it) */
type Hold = 'under' | 'over';
/** The palms' own direction, square to the hands and to the bar. */
function facing(P: Pose, hold: Hold): V3 {
  const A = P.arms.R;
  const hand = across(norm(sub(A.w, A.h)), [0, 0, 1]);
  return norm(cross(norm(hand), [0, 0, hold === 'under' ? 1 : -1]));
}

/**
 * An EZ bar held `z` cm out: a slanted stretch in the middle of each hand,
 * its outer end up toward the palm, so the thumbs turn up out of flat. Held
 * wide, the hands are on the outer bends; held close, on the inner ones, the
 * bar turned over.
 */
function ez(z: number, hold: Hold) {
  const wide = z > 16;
  const bends: [number, number][] = [...(wide ? [[5.5, RISE] as [number, number]] : []), [z - LONG, -RISE], [z + LONG, RISE], ...(wide ? [] : [[z + 3 * LONG, -RISE] as [number, number]])];
  const held = bar({ half: 63, sleeve: 44, plates: [[50, 13, 3.5]], bends }, { along: () => [0, 0, 1], up: (P) => facing(P, hold) });
  return {
    ...held,
    grip: {
      bar(P: Pose, s: Side): V3 {
        const [x, y] = facing(P, hold);
        const k = (s === 'R' ? RISE : -RISE) / LONG;
        return norm([x * k, y * k, 1]);
      },
    },
    /** (a flat drawing doesn't say which way a palm faces; its hands may even turn over on the way) */
    palms(P: Pose): Pose {
      const palm = facing(P, hold);
      return { ...P, arms: { R: { ...P.arms.R, palm }, L: { ...P.arms.L, palm } } };
    },
  };
}

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag };
const SIDE = { yaw: 8, pitch: 5 };
const short = { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
const swing = { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE } satisfies Lift3D['faults'][string];
const strays = { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE } satisfies Lift3D['faults'][string];

/** what the lifter sits or lies on, under the bar */
const on =
  (make: (kit: Kit, g: Object3D) => void, held: ReturnType<typeof ez>): Lift3D['build'] =>
  (kit, set) => {
    const g = new Group();
    make(kit, g);
    set.add(g);
    kit.weld(g, false);
    return held.build(kit, set);
  };
/** the bar's ends, for a screen with the room */
const ends = (x: number, ...ys: number[]): V3[] => ys.flatMap((y) => [-1, 1].map((k): V3 => [x, y, k * 60]));

/* ---------- standing curls ---------- */

/** The bar kept off the body where it bends back toward it: at its middle held overhand, beside the hands held underhand. */
const offBody = (P: Pose, hold: Hold): Pose => {
  const back = mul(facing(P, hold), hold === 'over' ? RISE : -RISE);
  return nudge(clear(nudge(P, back)), mul(back, -1));
};
const under = ez(20, 'under');
const curl: Lift3D = {
  open: { yaw: 34, pitch: 8 },
  grip: under.grip,
  hold: (P) => under.palms(offBody(P, 'under')),
  build: under.build,
  ghost: under.ghost,
  travel: beside(31),
  arcs: [elbows],
  marks: ['low', 'high', atElbow],
  faults: { swing, elbow: strays },
  wide: ends(10, 78, 140),
};
const over = ez(22, 'over');
const reverse: Lift3D = {
  ...curl,
  grip: over.grip,
  hold: (P) => over.palms(offBody(P, 'over')),
  build: over.build,
  ghost: over.ghost,
  faults: { swing, wrist: { at: (P) => both((s) => P.arms[s].h), r: 6.5, view: SIDE } },
};

/* ---------- preacher curl: the upper arms on a sloping pad ---------- */

const close = ez(7, 'under');
const preacher: Lift3D = {
  open: { yaw: 38, pitch: 10 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 6 }],
  grip: close.grip,
  hold: (P) => close.palms(offPad(P)),
  build: on((kit, g) => preacherBench(kit, g, -33, 11.5, 39, 44), close),
  ghost: close.ghost,
  travel: beside(26),
  arcs: [elbows],
  marks: [atHead, 'high', 'low'],
  faults: {
    lift: strays,
    short,
    drop: { at: (P) => both((s) => P.arms[s].h), r: 8, always: true },
  },
  wide: ends(60, 66, 110),
};

/* ---------- French press: sitting, the bar down behind the head ---------- */

const behind = ez(14, 'over');
const french: Lift3D = {
  open: { yaw: 47, pitch: 8 },
  more: [
    { id: 'side', label: 'Side', yaw: 0, pitch: 3 },
    { id: 'back', label: 'Back', yaw: 215, pitch: 8 },
  ],
  grip: behind.grip,
  hold: behind.palms,
  build: on((kit, g) => seat(kit, g, [3, 43, 0], 36, -28), behind),
  ghost: behind.ghost,
  travel: beside(28),
  arcs: [elbows],
  marks: [atBack, 'high', 'low'],
  faults: {
    flare: { ...strays, view: { yaw: 90, pitch: 5 } },
    short,
  },
  wide: ends(-20, 108, 168),
};

/* ---------- skull crusher: lying, the bar to just behind the head ---------- */

const GRIP = 23;
const skullBar = ez(GRIP, 'over');
const skull: Lift3D = {
  open: { yaw: 26, pitch: 14 },
  grip: skullBar.grip,
  // (the hands stay where they are on the bar when the elbows flare)
  hold: (P) => skullBar.palms(P.arms.R.h[2] > GRIP + 0.1 ? nudge(P, [0, 0, GRIP - P.arms.R.h[2]], SIDES) : P),
  build: on((kit, g) => flatBench(kit, g, 41), skullBar),
  ghost: skullBar.ghost,
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [atElbow, 'low', 'high'],
  faults: {
    flare: { ...strays, view: { yaw: 64, pitch: 40 } },
    drift: { ...short, arc: undefined },
  },
  frame: [
    [-66, 2, 23],
    [-66, 2, -23],
  ],
  wide: ends(-78, 56, 108),
};

export const LIFTS: Record<string, Lift3D> = {
  'ez-bar-curl': curl,
  'reverse-ez-bar-curl': reverse,
  'ez-preacher-curl': preacher,
  'ez-bar-french-press': french,
  'skull-crusher': skull,
};
