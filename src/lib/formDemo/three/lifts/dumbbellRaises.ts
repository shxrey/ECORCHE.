import { Group } from 'three';
import { arm as armTo, type Pose, type Side } from '../../body';
import { add, cross, madd, neg, norm, sstep, sub, type V3 } from '../../math';
import { lay } from '../gear';
import type { Lift3D } from '../lift';
import { post } from './benches';
import { AHEAD, aside, byPost, dumbbells, eachElbow, eachHand, elbows, forward, FRONT, SIDE, travel } from './dumbbells';
import { atBack, atElbow, atHead, both } from './parts';

/** Raises, a shrug and a side bend, standing with dumbbells. */

const UP: V3 = [0, 1, 0];
const RIGHT: readonly Side[] = ['R'];
/** how far the upper arm has come up from hanging straight down */
const lifted: Lift3D['arcs'][number] = {
  id: 'lift',
  label: 'Arm lift',
  at: (P, s) => [madd(P.arms[s].s, UP, -30), P.arms[s].s, P.arms[s].e],
  r: 17,
  tag: (P, s) => add(P.arms[s].s, [0, -24, s === 'R' ? 16 : -16]),
};
const shoulders = { at: (P) => both((s) => P.shoulder[s]), r: 9 } satisfies Lift3D['faults'][string];
const rocks = { at: (P) => [P.neck], r: 12, view: SIDE } satisfies Lift3D['faults'][string];

/* ---------- raises ---------- */

const overhand = dumbbells({ half: 12.5, r: 6.5 });
const frontRaise: Lift3D = {
  ...overhand,
  hold: (P) => forward(P, (s) => 5 * (1 - sstep(84, 106, P.arms[s].h[1]))),
  open: { yaw: 40, pitch: 8 },
  travel,
  arcs: [{ ...lifted, tag: (P, s) => add(P.arms[s].s, [10, -24, 0]) }],
  marks: ['low', 'high', atElbow],
  faults: { swing: rocks, high: { ...eachHand, arc: 'lift', view: SIDE } },
  // (as high as “Too high” goes)
  frame: [[50, 190, 0]],
};

const level = dumbbells({ half: 13, r: 6.5 });
const lateralRaise: Lift3D = {
  ...level,
  hold: (P) => aside(P, 30),
  open: { yaw: 62, pitch: 8 },
  travel,
  arcs: [lifted],
  marks: [atHead, atElbow, 'low'],
  faults: { shrug: { ...shoulders, view: FRONT }, swing: rocks },
};

const POST: V3 = [5, 176, -26];
const leaning = byPost(dumbbells({ thumb: AHEAD, sides: RIGHT, half: 13, r: 6.5, on: (kit, g) => post(kit, g, POST, [0, -40]) }), [5, 151, -26], [0, -1, -1]);
const leanAway: Lift3D = {
  ...leaning,
  hold: (P) => leaning.palms(P),
  one: 'R',
  open: { yaw: 70, pitch: 7 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  travel,
  arcs: [lifted],
  marks: [(P) => P.arms.L.h, 'high', 'low'],
  faults: {
    fault: { at: (P) => [P.arms.R.e], r: 8, arc: 'lift', view: FRONT },
    bend: { at: (P) => [P.arms.R.h], r: 8, view: FRONT },
  },
  frame: [
    [-18, 2, -66],
    [28, 2, -66],
    [5, 178, -26],
  ],
};

const hanging = dumbbells({ half: 12, r: 6.5 });
const reverseFly: Lift3D = {
  ...hanging,
  open: { yaw: 44, pitch: 12 },
  travel,
  arcs: elbows,
  marks: [atBack, 'high', 'low'],
  faults: { row: { ...eachElbow, arc: 'elbow', view: FRONT }, rise: rocks },
  // (as high as the head gets as the chest comes up)
  frame: [[14, 154, 0]],
};

/* ---------- shrug ---------- */

const heavy = dumbbells({ half: 15, r: 8.5 });
const shrug: Lift3D = {
  ...heavy,
  hold: (P) => aside(P, 33),
  open: { yaw: 48, pitch: 8 },
  travel,
  arcs: elbows,
  marks: [atHead, (P, _l, _h, s) => P.shoulder[s], 'low'],
  faults: { roll: { ...shoulders, view: SIDE }, arms: { ...eachElbow, arc: 'elbow' }, short: shoulders },
};

/* ---------- side bend ---------- */

const ONE = { half: 14, r: 8.5 };
const single = dumbbells({ ...ONE, sides: RIGHT });
/** the left hand holds one too only where it's wrong: hanging down, not behind the head */
const second = (P: Pose) => P.arms.L.h[1] < P.shoulder.L[1] - 20;
/** The free hand open on the back of the head, the elbow out to the side. */
function behindHead(P: Pose): Pose {
  if (second(P)) return aside(P, 33);
  const H = P.headF;
  const hand = madd(madd(madd(P.head, H.r, -6), H.f, -9.5), H.u, -3);
  const L = armTo(P, 'L', { hand, handDir: norm(add(add(H.r, neg(H.f)), madd([0, 0, 0], H.u, 0.5))), elbow: sub(P.arms.L.e, P.arms.L.s), palm: H.f });
  return aside({ ...P, arms: { ...P.arms, L } }, 33, RIGHT);
}
const sideBend: Lift3D = {
  ...single,
  hold: behindHead,
  // (the fingers close when there's a dumbbell to hold)
  grip: { ...single.grip, curl: (P) => (second(P) ? [84, 92] : [10, 16]) },
  build(kit, set, start) {
    const right = single.build(kit, set, start);
    const g = new Group();
    const d = kit.dumbbell(ONE);
    g.add(d);
    set.add(g);
    return {
      update(P) {
        right.update(P);
        g.visible = second(P);
        const A = P.arms[g.visible ? 'L' : 'R'];
        lay(d, A.h, cross(A.palm, norm(sub(A.w, A.h))));
      },
    };
  },
  one: 'R',
  open: { yaw: 82, pitch: 6 },
  more: [{ id: 'back', label: 'Back', yaw: 262, pitch: 6 }],
  travel,
  arcs: [
    {
      id: 'bend',
      label: 'Side bend',
      at: (P) => [madd(P.waist, P.pelvis.u, 30), P.waist, P.neck],
      r: 26,
      tag: (P) => madd(P.waist, P.pelvis.u, 44),
    },
  ],
  marks: ['low', (P) => P.waist, (P) => P.legs.R.toe],
  faults: { both: { at: (P) => [P.arms.L.h], r: 9 }, hips: { at: (P) => [P.hip], r: 13, arc: 'bend' } },
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-front-raise': frontRaise,
  'dumbbell-lateral-raise': lateralRaise,
  'lean-away-lateral-raise': leanAway,
  'bent-over-reverse-fly': reverseFly,
  'dumbbell-shrug': shrug,
  'dumbbell-side-bend': sideBend,
};
