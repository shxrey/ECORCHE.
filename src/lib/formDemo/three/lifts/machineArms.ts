import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, norm, rot, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { holding, OVER } from './cables';
import { at, pad, padFrom, riding, roller, stackBeside } from './machines';
import { atHead, atHip, beside, both } from './parts';
import { elbows, grip, housing, stool, swung, type Axle } from './swings';

/** Machines for the arms with the elbows on a pad, a curl and an extension; and the crunch machine. */

const SIDE = { yaw: 8, pitch: 5 };
const Z: V3 = [0, 0, 1];

/* ---------- curl and extension: a bar on arms that turn at the elbows ---------- */

const ELBOW: Axle = { hub: [30.42, 80.92, 0], along: Z };
const OUT = 31;
/** What both sit at: the arm pad on its post, and the axle either side of it. */
function desk(kit: Kit, g: Group, start: Pose) {
  stool(kit, g, 54, -28, 46, [52, 26], 14);
  const { s, e } = start.arms.R;
  const down = norm(sub(at(e, 0), at(s, 0)));
  /** so far down the upper arms' line from the shoulders, and so far under it */
  const on = (along: number, below: number): V3 => madd(madd(at(s, 0), down, along), rot(down, Z, -90), below);
  padFrom(kit, g, on(44, 5.2), on(20, 5.2), 52);
  const low = on(36, 16);
  kit.beam([low[0], 3, 0], low, 7, 7, kit.frame, g);
  kit.beam(at(low, -OUT - 3), at(low, OUT + 3), 5, 5, kit.frame, g);
  for (const k of [-1, 1]) {
    const near = kit.screen([0, 0, k]);
    kit.beam(at(low, k * (OUT + 5)), at(ELBOW.hub, k * (OUT + 5)), 5, 3, near(kit.frame, 0.35), g);
    housing(kit, g, ELBOW.hub, k * (OUT + 2.4), near(kit.iron, 0.3));
  }
}
const machine = (from: V3, thumb: V3) => {
  const arms = swung(ELBOW, from, thumb);
  return {
    grip: arms.grip,
    hold: arms.hold,
    build(kit, set, start) {
      const still = new Group();
      desk(kit, still, start);
      set.add(still);
      kit.weld(still, false);
      const move = arms.arms(kit, set, (g, k, near) => {
        kit.beam(at(ELBOW.hub, k * OUT), at(from, k * OUT), 5, 3, near(kit.frame, 0.35), g);
        kit.rod(at(from, 0), at(from, k * OUT), 1.6, kit.rubber, g);
      });
      const raise = stackBeside(kit, set, 6, -60);
      return {
        update(P) {
          move(P);
          raise(Math.abs(arms.turned(P)) * 0.24);
        },
      };
    },
    travel: beside(18),
    arcs: elbows,
    marks: [atHead, 'high', 'low'],
    faults: {
      short: { at: (P: Pose) => both((s) => P.arms[s].h), r: 9, arc: 'elbow', view: SIDE },
      partial: { at: (P: Pose) => both((s) => P.arms[s].h), r: 9, arc: 'elbow', view: SIDE },
    },
  } satisfies Partial<Lift3D>;
};
const curl: Lift3D = {
  ...machine([55.98, 61.67, 18], Z),
  open: { yaw: 34, pitch: 11 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
};
const extension: Lift3D = {
  ...machine([37.08, 112.22, 18], [0, 0, -1]),
  open: { yaw: 30, pitch: 11 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
};

/* ---------- crunch ---------- */

const over = holding(OVER);
const ARMS = 28;
/** what's `up` the chest from the base of the neck, and `ahead` of it */
const chestAt = ({ neck, thorax: { u, f } }: Pose, up: number, ahead: number, z = 0): V3 => at(madd(madd(neck, u, up), f, ahead), z);
const crunch: Lift3D = {
  ...over,
  // (the forearms a little farther out, clear of what carries the roller)
  hold: (P) => over.palms(nudge(P, madd([0, 0, 0], P.thorax.f, 9))),
  open: { yaw: 50, pitch: 9 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 54, -34, 24, [76, 52]);
    // a pad that only holds the hips: the back has to round
    pad(kit, still, [-11.8, 65, 0], [1, 0, 0], 26, 30);
    kit.beam([-24, 3, 0], [-24, 76, 0], 6, 6, kit.frame, still);
    kit.beam([-24, 65, 0], [-20, 65, 0], 6, 6, kit.frame, still);
    const { base: hinge } = start;
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k]);
      kit.beam([-34, 3, 33 * k], [-34, hinge[1], 33 * k], 5, 4, near(kit.frame, 0.4), still);
      kit.beam([-34, hinge[1], 33 * k], at(hinge, 33 * k), 5, 4, near(kit.frame, 0.4), still);
      housing(kit, still, hinge, 33 * k, near(kit.iron, 0.3));
    }
    set.add(still);
    kit.weld(still, false);
    // the lever: a roller on the upper chest, and a grip beside each shoulder
    const { g, move } = riding(set, start, (P) => [P.base, sub(P.neck, P.base)]);
    const mid = chestAt(start, -14, 23);
    roller(kit, g, mid, 11.5, 5);
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k])(kit.frame, 0.35);
      const h = at(start.arms.R.h, k * ARMS);
      kit.beam(at(hinge, k * ARMS), at(mid, k * ARMS), 5, 3, near, g);
      kit.beam(at(mid, k * ARMS), h, 5, 3, near, g);
      kit.rod(at(mid, k * 13), at(mid, k * ARMS), 1.4, kit.steel, g);
      grip(kit, g, at(h, k * start.arms.R.h[2]), [0, 0, -k], 10, 7);
    }
    kit.weld(g);
    const raise = stackBeside(kit, set, -58, 0, 118, 0);
    const lean = (P: Pose) => Math.atan2(P.thorax.u[0], P.thorax.u[1]);
    const from = lean(start);
    return {
      update(P) {
        move(P);
        raise((lean(P) - from) * 26);
      },
    };
  },
  travel: (P) => chestAt(P, -14, 23, 24),
  arcs: [
    {
      id: 'trunk',
      label: 'Trunk',
      at: (P) => [add(P.base, [0, 30, 0]), P.base, madd(P.base, P.thorax.u, 30)],
      r: 26,
      tag: (P) => add(P.base, [-30, 26, 0]),
    },
  ],
  marks: [(P, _l, _h, s) => P.shoulder[s], atHead, atHip],
  faults: {
    short: { at: (P) => [P.neck], r: 13, arc: 'trunk', view: SIDE },
    chin: { at: (P) => [P.head], r: 13, view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'machine-preacher-curl': curl,
  'machine-triceps-extension': extension,
  'machine-crunch': crunch,
};
