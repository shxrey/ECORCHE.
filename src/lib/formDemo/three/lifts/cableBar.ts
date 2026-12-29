import { swingPose, type Pose } from '../../body';
import { DEG, madd, mix, smooth, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { backPad } from './benches';
import { holding, onCable, onV, OVER, straightBar, UNDER, vBar } from './cables';
import { clear } from './clear';
import { atElbow, atHead, beside, both, elbow, elbowTag } from './parts';

/** Bars on a free-standing cable column: curls and an upright row from a low pulley, pushdowns and the pullover from a high one. */

const over = holding(OVER);
const under = holding(UNDER);
const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
const SIDE = { yaw: 8, pitch: 5 };
const strays = { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE } satisfies Lift3D['faults'][string];
const short = { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
/** the bar in straight arms slides on the front of the thighs, never into them */
const onThighs = (P: Pose) => clear(P, { hang: true });

/* ---------- from a low pulley ---------- */

const LOW = { x: 112, y: 11, reach: 20 };
const curl: Lift3D = {
  ...onCable({ column: LOW, handle: straightBar(30, [12, 27]) }),
  open: { yaw: 28, pitch: 8 },
  grip: under.grip,
  hold: (P) => under.palms(onThighs(P)),
  travel: beside(33),
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { drift: strays, short },
};

const AHEAD = { x: 108, y: 11, reach: 20 };
const preacher: Lift3D = {
  ...onCable({
    column: AHEAD,
    handle: straightBar(30, [11, 26]),
    on(kit, g) {
      // the arm pad starts at the chest and runs down past the elbows
      const at = backPad(kit, g, [0, 56, 0], -36, 9, 38, -37.8, 50);
      kit.beam([at(25, 28)[0], 1, 0], at(25, 28), 6, 6, kit.frame, g);
      kit.padAt([-2, 44.8, 0], 34, 32, 7, g);
      kit.beam([-4, 1, 0], [-4, 37, 0], 7, 7, kit.frame, g);
      kit.beam([-20, 3, 0], [54, 3, 0], 6, 6, kit.frame, g);
      for (const x of [-20, 54]) {
        kit.beam([x, 3, -21], [x, 3, 21], 6, 5, kit.frame, g);
        for (const k of [-1, 1]) kit.box([x, 2.8, k * 21], [6.6, 5.6, 2.4], 0.8, kit.rubber, g);
      }
    },
  }),
  open: { yaw: 34, pitch: 10 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: under.grip,
  hold: under.palms,
  travel: beside(33),
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { short, lift: strays },
};

const FACING = { x: 76, y: 11, reach: 20 };
const upright: Lift3D = {
  ...onCable({ column: FACING, handle: straightBar(32, [14, 29]) }),
  open: { yaw: 42, pitch: 8 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  bend: true,
  grip: over.grip,
  hold: (P) => over.palms(clear(P)),
  travel: beside(35),
  arcs: elbows,
  marks: ['low', atElbow, 'high'],
  faults: {
    fault: { ...strays, view: { yaw: 70, pitch: 6 } },
    away: { ...short, arc: undefined },
  },
};

/* ---------- from a high pulley ---------- */

const OVERHEAD = { x: 100, y: 208, reach: 24 };
/**
 * "Hinging to pull": the trunk tips from nearly upright to well over as the
 * bar comes down, and back as it rises. (The flat drawing starts each pull
 * already tipped, so its lifter jumps there from one frame to the next.)
 */
function hinging(P: Pose, p: number): Pose {
  const lean = Math.atan2(P.pelvis.u[0], P.pelvis.u[1]) / DEG;
  const more = mix(10, 46, Math.sin((Math.PI / 2) * smooth(p))) - lean;
  return { ...swingPose(P, P.hip, [0, 0, 1], -more), legs: P.legs };
}
const pullover: Lift3D = {
  ...onCable({ column: OVERHEAD, handle: straightBar(27, [8, 24]) }),
  open: { yaw: -24, pitch: 6 },
  more: [{ id: 'back', label: 'Back', yaw: -70, pitch: 8 }],
  bend: true,
  grip: over.grip,
  hold: (P, { p, mode }) => over.palms(onThighs(mode === 'swing' ? hinging(P, p) : P)),
  travel: beside(30),
  arcs: [
    {
      id: 'arms',
      label: 'Arms',
      // the arms against the trunk's own line, as the readout under the picture measures them
      at: (P, s) => [P.arms[s].h, P.arms[s].s, madd(P.arms[s].s, P.thorax.u, -40)],
      r: 15,
      tag: (P, s) => madd(P.arms[s].s, P.thorax.f, 21),
    },
  ],
  marks: [atHead, 'high', 'low'],
  faults: {
    bend: { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE },
    swing: { at: (P) => [P.neck], r: 11, view: SIDE },
    short: { ...short, arc: 'arms' },
  },
};

const HIGH = { x: 76, y: 204, reach: 24 };
const push = (handle: Parameters<typeof onCable>[0]['handle'], held: ReturnType<typeof holding>, column = HIGH): Lift3D => ({
  ...onCable({ column, handle }),
  open: { yaw: -26, pitch: 7 },
  grip: held.grip,
  hold: (P) => held.palms(onThighs(P)),
  travel: beside(28),
  arcs: elbows,
  marks: [atElbow, 'high', 'low'],
  faults: { drift: strays, short },
});
const straight = push(straightBar(24, [7, 21]), over);
const pushdown: Lift3D = {
  ...straight,
  marks: [atHead, 'high', 'low'],
  faults: { ...straight.faults, lean: { at: (P: Pose): V3[] => [P.waist], r: 12, view: SIDE } },
};
const BACK = { x: 92, y: 194, reach: 22 };

export const LIFTS: Record<string, Lift3D> = {
  'cable-curl': curl,
  'cable-preacher-curl': preacher,
  'straight-arm-pullover': pullover,
  'cable-pushdown': pushdown,
  'pushdown-v-bar': push(vBar(14), holding(onV(BACK)), BACK),
  'reverse-grip-pushdown': push(straightBar(29, [11, 26]), under, BACK),
  'cable-upright-row': upright,
};
