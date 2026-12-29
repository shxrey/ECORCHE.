import { arm as armTo, type Pose, type Side } from '../../body';
import { add, angleAt, clamp, madd, neg, norm, rot, solve, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { flatBench, incline, upright } from './benches';
import { headUp } from './clear';
import { dumbbells, eachElbow, eachHand, elbows, FRONT, on, room, SIDE, travel } from './dumbbells';
import { atBack, atElbow, hands, lowBack } from './parts';

/** Long arcs lying down or sitting: flyes, triceps extensions and the pullover. The last two hold one dumbbell in both hands. */

/* ---------- flyes ---------- */

const pressed = { ...eachElbow, arc: 'elbow', view: FRONT } satisfies Lift3D['faults'][string];
const deep = { ...eachHand, view: FRONT } satisfies Lift3D['faults'][string];
/** the thumbs toward the head, the palms facing each other over the chest */
const up = (P: Pose): V3 => P.thorax.u;

const wide = dumbbells({ thumb: up, on: (kit, g) => flatBench(kit, g, 41) });
const fly: Lift3D = {
  ...wide,
  hold: wide.palms,
  open: { yaw: 56, pitch: 18 },
  travel,
  arcs: elbows,
  marks: ['high', 'low', atElbow],
  faults: { bent: pressed, deep },
  frame: [
    [-82, 30, 0],
    [-66, 2, 23],
    [-66, 2, -23],
  ],
};
const sloped = dumbbells({ thumb: up, on: (kit, g) => incline(kit, g, -30) });
const inclineFly: Lift3D = {
  ...sloped,
  hold: sloped.palms,
  open: { yaw: 54, pitch: 14 },
  travel,
  arcs: elbows,
  marks: ['high', 'low', atElbow],
  faults: { bent: pressed, deep },
  frame: [
    [-78, 86, 0],
    [-66, 2, 20],
    [-66, 2, -20],
  ],
};

/* ---------- lying extension: a dumbbell beside each ear ---------- */

const beside = dumbbells({ half: 12, r: 6, on: (kit, g) => flatBench(kit, g, 42.5) });
const lying: Lift3D = {
  ...beside,
  hold: beside.palms,
  open: { yaw: 26, pitch: 14 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 8 }],
  travel,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { drift: { ...eachElbow, view: SIDE }, short: { ...eachHand, arc: 'elbow', view: SIDE } },
  frame: [
    ...room([-88, 62, 18], 8),
    [-66, 2, 23],
    [-66, 2, -23],
  ],
};

/* ---------- one dumbbell, both palms under its top plate ---------- */

const ONE = { half: 13.5, r: 8 };
/** from the middle of the dumbbell to the inner face of its top plate, from that to the middle of a hand, and each hand out from the handle, cm */
const PLATE = ONE.half - 7;
const FLAT = 4.5;
const APART = 5.4;
/** as straight as the elbows measure to a hand that's bent back, degrees */
const MOST = 163;
const Z: V3 = [0, 0, 1];

/** Which way the dumbbell stands: up through the plate that's in the hands. */
type Stands = (P: Pose) => V3;
/**
 * The drawings hold a single dumbbell with two fists beside it. In the round
 * the palms are flat under its top plate, either side of the handle, the
 * wrists bent back. The elbows keep the drawing's angle (`least` where the
 * dumbbell needs more room) and point toward `pole`.
 */
const under = (stands: Stands, pole: (P: Pose, s: Side) => V3, least = 0) => (P: Pose): Pose => {
  const plate = stands(P);
  const over = rot(plate, Z, 90);
  const arm = (s: Side) => {
    const k = s === 'R' ? 1 : -1;
    const A = P.arms[s];
    const [x, y] = norm([A.h[0] - A.s[0], A.h[1] - A.s[1], 0]);
    const fingers = norm([over[0], over[1], -0.3 * k]);
    const out = pole(P, s);
    const reach = (far: number) => armTo(P, s, { hand: [A.s[0] + x * far, A.s[1] + y * far, k * APART], handDir: fingers, elbow: out, crease: neg(out), palm: plate });
    const want = clamp(angleAt(A.s, A.e, A.h), least, MOST);
    return reach(
      solve(
        (far) => {
          const B = reach(far);
          return angleAt(B.s, B.e, B.h) - want;
        },
        12,
        55,
        18,
      ),
    );
  };
  return { ...P, arms: { R: arm('R'), L: arm('L') } };
};
const single = (stands: Stands, bench: Parameters<typeof on>[0]): Pick<Lift3D, 'build' | 'ghost' | 'grip'> => {
  const place = (d: ReturnType<Kit['dumbbell']>) => (P: Pose) => lay(d, madd(hands(P), stands(P), FLAT - PLATE), stands(P));
  return {
    grip: { open: { R: 'flat', L: 'flat' } },
    build: on(bench, (kit, set) => {
      const d = kit.dumbbell(ONE);
      set.add(d);
      return { update: place(d) };
    }),
    ghost(kit, set, ghost) {
      const group = kit.dumbbell({ ...ONE, ghost });
      set.add(group);
      return { group, update: place(group) };
    },
  };
};

/** The arms' own line, from between the shoulders to the hands. */
const reachOf = (P: Pose): V3 => {
  const [x, y] = sub(hands(P), P.arms.R.s);
  return norm([x, y, 0]);
};
/** the most the elbows fold: the dumbbell has to clear the head, degrees */
const LEAST = 103;
/** in line with the arms, and hanging straight down as the elbows fold */
const inLine: Stands = (P) => rot(reachOf(P), Z, -2.2 * clamp(142 - angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h), 0, 142 - LEAST));
const cup = under(inLine, (P, s) => add(rot(reachOf(P), Z, -90), [0, 0, s === 'R' ? 0.9 : -0.9]), LEAST);
const pullover: Lift3D = {
  ...single(inLine, (kit, g) => flatBench(kit, g, 41)),
  // (the drawing's head sinks into the bench as the ribs flare)
  hold: (P) => cup(headUp(P, 48)),
  open: { yaw: 28, pitch: 16 },
  travel: hands,
  arcs: elbows,
  marks: ['high', atElbow, 'low'],
  faults: { bent: { ...eachElbow, arc: 'elbow', view: SIDE }, arch: { at: (P) => [lowBack(P)], r: 12, view: SIDE } },
  frame: [
    [-54, 118, 0],
    [-66, 2, 23],
    [-66, 2, -23],
  ],
};

/** upright, its foot swung out behind the back as it comes down */
const behind: Stands = (P) => rot([0, 1, 0], Z, -16);
const overhead: Lift3D = {
  ...single(behind, (kit, g) => upright(kit, g, -86, -36)),
  hold: (P, { mode }) => under(behind, (_P, s) => (mode === 'flare' ? [0.3, 0.3, s === 'R' ? 1 : -1] : [1, 0.6, s === 'R' ? 0.3 : -0.3]))(P),
  open: { yaw: 42, pitch: 8 },
  more: [{ id: 'back', label: 'Back', yaw: 215, pitch: 8 }],
  travel: hands,
  arcs: elbows,
  marks: [atBack, 'low', 'high'],
  faults: { half: { ...eachHand, arc: 'elbow', view: SIDE }, flare: { ...eachElbow, view: FRONT } },
};

export const LIFTS: Record<string, Lift3D> = {
  'dumbbell-fly': fly,
  'incline-dumbbell-fly': inclineFly,
  'lying-dumbbell-extension': lying,
  'dumbbell-pullover': pullover,
  'dumbbell-overhead-extension': overhead,
};
