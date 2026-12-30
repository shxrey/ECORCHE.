import type { Arm, Pose } from '../../body';
import { across, angleAt, angleBetween, madd, mix3, mul, norm, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { proneBench } from './benches';
import { AHEAD, dumbbells, eachElbow, eachHand, elbows, IN, OUT, room, SIDE, travel } from './dumbbells';
import { atBack, atElbow, atHead, both } from './parts';

/** Lying face down on an incline bench: rows, a shrug, two raises and a curl. */

/** from behind and above, where the working back shows */
const BEHIND = { yaw: -48, pitch: 14 };
const VIEWS: Lift3D['more'] = [
  { id: 'side', label: 'Side', yaw: 0, pitch: 4 },
  { id: 'front', label: 'Front', yaw: 90, pitch: 6 },
];
const row = { ...eachElbow, view: { yaw: -70, pitch: 16 } } satisfies Lift3D['faults'][string];

/* ---------- rows and the shrug ---------- */

const neutral = dumbbells({ thumb: AHEAD, on: (kit, g, start) => proneBench(kit, g, start) });
const supported: Lift3D = {
  ...neutral,
  hold: neutral.palms,
  open: { yaw: -38, pitch: 12 },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { chest: { at: (P) => [P.neck], r: 12, view: SIDE }, short: { ...eachHand, arc: 'elbow', view: SIDE } },
  // (the head, as the chest comes up off the pad)
  frame: [[24, 151, 0]],
};

/** how far each upper arm has lifted from hanging, as the readout under the raises measures it */
const lifted = (P: Pose, s: 'R' | 'L') => angleBetween(sub(P.arms[s].e, P.shoulder[s]), [0, -1, 0]);
/** the thumbs turn in as the elbows travel wide */
const half = dumbbells({ thumb: (P, s) => mix3([0.8, 0, -0.6], IN(), sstep(15, 80, lifted(P, s))), on: (kit, g, start) => proneBench(kit, g, start) });
const rearDelt: Lift3D = {
  ...half,
  hold: half.palms,
  open: BEHIND,
  more: VIEWS,
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { fault: row, low: row },
  frame: room([44, 74, 62], 6),
};

const kelso: Lift3D = {
  ...neutral,
  hold: (P) => neutral.palms(nudge(P, [0, 0, 2 + 6 * sstep(50, 74, P.arms.R.h[1])])),
  open: BEHIND,
  more: VIEWS,
  travel,
  arcs: elbows,
  marks: ['low', atBack, atElbow],
  faults: {
    fault: { ...eachElbow, arc: 'elbow', view: SIDE },
    hike: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: BEHIND },
  },
};

/* ---------- raises ---------- */

/** how much the elbows have bent, which turns a raise into a row: 0 to 1 */
const rowing = (P: Pose, s: 'R' | 'L') => sstep(173, 85, angleAt(P.arms[s].s, P.arms[s].e, P.arms[s].h));
/** Thumbs ahead while the arms hang, and up at the top. */
const upward = (P: Pose, s: 'R' | 'L') => mix3(mix3([1, 0, 0], [0.25, 1, 0], sstep(15, 80, lifted(P, s))), [0.3, 0, -1], rowing(P, s));
const thumbsUp = dumbbells({ half: 11.5, r: 5.6, thumb: upward, on: (kit, g, start) => proneBench(kit, g, start) });
/** The whole arm turns its thumb up, from the shoulder: a forearm on its own doesn't turn that far. */
function turned(P: Pose): Pose {
  const Q = thumbsUp.palms(P);
  const arm = (s: 'R' | 'L'): Arm => {
    const A = Q.arms[s];
    const [x, y, z] = upward(P, s);
    const along = norm(sub(A.e, A.s));
    const long = norm(across(madd(mul(A.palm, 0.4), [x, y, s === 'R' ? z : -z], 0.9), along));
    return { ...A, ant: norm(across(mix3(long, A.ant, rowing(P, s)), along)) };
  };
  return { ...Q, arms: { R: arm('R'), L: arm('L') } };
}
const raise: Lift3D = {
  ...thumbsUp,
  hold: turned,
  open: { yaw: -58, pitch: 14 },
  more: VIEWS,
  travel,
  arcs: [
    {
      id: 'lift',
      label: 'Arm lift',
      at: (P, s) => [P.arms[s].e, P.shoulder[s], [P.shoulder[s][0], P.shoulder[s][1] - 40, P.shoulder[s][2]]],
      r: 15,
      tag: (P, s): V3 => [P.shoulder[s][0], P.shoulder[s][1] - 26, P.shoulder[s][2] + (s === 'R' ? 14 : -14)],
    },
  ],
  marks: ['low', 'high', atElbow],
  faults: { fault: eachHand, sweep: { ...eachHand, view: { yaw: -70, pitch: 38 } } },
};
const wide: Lift3D = { ...raise, frame: room([76, 146, 58], 4), faults: { fault: eachHand, wide: { ...eachHand, view: { yaw: -70, pitch: 38 } } } };

/* ---------- spider curl ---------- */

const curled = dumbbells({ thumb: OUT, on: (kit, g, start) => proneBench(kit, g, start, { to: 40, wide: 25 }) });
const spider: Lift3D = {
  ...curled,
  hold: (P) => curled.palms(nudge(P, [0, 0, 1])),
  open: { yaw: 40, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { elbow: { ...eachElbow, view: SIDE }, short: { ...eachHand, arc: 'elbow', view: SIDE } },
  frame: [[78, 84, 15]],
};

export const LIFTS: Record<string, Lift3D> = {
  'chest-supported-dumbbell-row': supported,
  'rear-delt-row': rearDelt,
  'kelso-shrug': kelso,
  'prone-t-raise': raise,
  'prone-y-raise': wide,
  'spider-curl': spider,
};
