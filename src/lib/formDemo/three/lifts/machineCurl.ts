import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, sstep, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { step } from './benches';
import { holding, OVER } from './cables';
import { shift } from './clear';
import { at, backrest, base, hipOpen, kneeOf, lever, pad, padFrom, riding, shin, SHIN, stackBeside } from './machines';
import { atHead, atHip, atKnee, both } from './parts';

/** The leg extension and the leg curls: a roller on a lever that turns about the knee, and a weight stack. */

const SIDE = { yaw: 6, pitch: 5 };
/** how far the stack's plates rise for each degree the lever turns, cm */
const LIFT = 0.3;
const short = { at: (P) => both((s) => P.legs[s].ankle), r: 9, arc: 'knee', view: SIDE } satisfies Lift3D['faults'][string];
const ankle = (P: Pose, s: 'R' | 'L' = 'R'): V3 => P.legs[s].ankle;

/** A grip each side at `h`, its line `lie`, on a bracket from `root`. */
function grips(kit: Kit, g: Group, h: V3, lie: V3, root: V3) {
  for (const k of [-1, 1]) {
    const [mid, from] = [at(h, k * h[2]), at(root, k * root[2])];
    const [a, b] = [madd(mid, lie, -8), madd(mid, lie, 8)];
    kit.rod(a, b, 1.6, kit.rubber, g);
    kit.ball(b, 1.95, kit.rubber, g);
    kit.beam(from, madd(a, lie, -0.6), 3.4, 3.4, kit.frame, g);
  }
}

/* ---------- on a seat: the leg extension, and the seated leg curl ---------- */

const SEAT_HIP: V3 = [0, 57, 0];
/** the axle, in line with the knees */
const AXLE: V3 = [43, 57, 0];
/** Its seat, its base, and the brackets that hold the axle. */
function chair(kit: Kit, g: Group, hip: number) {
  padFrom(kit, g, [-15, hip - 11.6, 0], [35, hip - 9.6, 0], 36);
  kit.beam([0, 3, 0], [0, hip - 19, 0], 8, 8, kit.frame, g);
  kit.beam([-8, hip - 21, 0], [22, hip - 19.6, 0], 6, 6, kit.frame, g);
  base(kit, g, -34, 62, [60, 44]);
  // (behind where the shins and the roller come back to)
  kit.beam([1, hip - 20, -28], [1, hip - 20, 28], 5, 5, kit.frame, g);
  for (const k of [-1, 1]) {
    const near = kit.screen([0, 0, k]);
    kit.beam([1, hip - 20, 28 * k], at(AXLE, 28 * k), 5, 3.4, near(kit.frame, 0.4), g);
  }
}

const HELD: V3 = [6, 51, 27];
const LIE: V3 = [0.42, 0.9075, 0];
const extension: Lift3D = {
  grip: { bar: LIE },
  // "Kicking it up": the flat drawing drops the hips back in one frame. Here they come up with the kick and settle again, over hands that stay on their handles
  hold(P, { p, mode }) {
    const up = SEAT_HIP[1] + (mode === 'swing' ? 5.2 * sstep(0.55, 1, p) : 0) - P.hip[1];
    const Q = up ? shift(P, [0, up, 0]) : P;
    return nudge(Q, [HELD[0] - Q.arms.R.h[0], HELD[1] - Q.arms.R.h[1], 0]);
  },
  build(kit, set, start) {
    const still = new Group();
    chair(kit, still, SEAT_HIP[1]);
    grips(kit, still, HELD, LIE, [1.6, 38, 27]);
    set.add(still);
    kit.weld(still, false);
    // the back pad, set as far back as the lifter leans
    const back = riding(set, start, (P) => [SEAT_HIP, P.thorax.u]);
    const on = backrest(kit, back.g, start, -2, 66);
    kit.beam(on(6, 10.4), madd(SEAT_HIP, start.thorax.u, -16), 5, 5, kit.frame, back.g);
    kit.weld(back.g);
    const swing = lever(kit, set, start, { axle: AXLE, bone: shin, reach: 35, on: 'front', skin: SHIN.front, arms: [-24, 24] });
    const raise = stackBeside(kit, set, -12, -50);
    return {
      update(P) {
        back.move(P);
        swing.move(P);
        raise(swing.turned(P) * LIFT);
      },
    };
  },
  open: { yaw: 28, pitch: 9 },
  travel: ankle,
  arcs: [kneeOf, hipOpen],
  marks: [atHead, (P, _l, _h, s) => madd(P.legs[s].ankle, P.legs[s].up, -7), atKnee, (P, _l, _h, s) => P.legs[s].toe],
  faults: {
    upright: { at: (P) => [P.neck], r: 13, arc: 'hip', view: SIDE },
    short,
    swing: { at: (P) => [P.hip], r: 13, view: SIDE },
  },
  // (the head, sitting upright)
  frame: [[-4, 148, 0]],
};

/** the thigh pad's handles, on either side of it */
const PAD_GRIP: V3 = [34, 71, 22];
const UPRIGHT: V3 = [0.17, 0.985, 0];
const seatedCurl: Lift3D = {
  grip: { bar: UPRIGHT },
  hold: (P) => nudge(P, [PAD_GRIP[0] - P.arms.R.h[0], PAD_GRIP[1] - P.arms.R.h[1], PAD_GRIP[2] - P.arms.R.h[2]]),
  build(kit, set, start) {
    const still = new Group();
    chair(kit, still, 55);
    // the back pad stays put: leaning forward takes the lifter off it, and sitting back puts them on it
    const lean = (-12 * Math.PI) / 180;
    const [u, f]: V3[] = [
      [Math.sin(lean), Math.cos(lean), 0],
      [Math.cos(lean), -Math.sin(lean), 0],
    ];
    const on = backrest(kit, still, { ...start, thorax: { ...start.thorax, u, f } }, -2, 62);
    kit.beam([-10, 34, 0], on(8, 10.4), 5, 5, kit.frame, still);
    // the pad that holds the thighs down, on an arm from the far side
    const [x, y] = [30, 63.6];
    pad(kit, still, [x, y, 0], [0.03, -1, 0], 15, 31, 6);
    kit.beam([x, y + 9.4, -29], [x, y + 9.4, 17], 4.4, 4.4, kit.frame, still);
    kit.beam([x, y + 9.4, -29], [x, 3, -29], 5, 5, kit.frame, still);
    kit.beam([x, 3, -29], [x, 3, 0], 5, 5, kit.frame, still);
    for (const k of [-1, 1]) {
      const h = at(PAD_GRIP, k * PAD_GRIP[2]);
      const [a, b] = [madd(h, UPRIGHT, -5), madd(h, UPRIGHT, 8.5)];
      kit.rod(a, b, 1.6, kit.rubber, still);
      kit.ball(b, 1.95, kit.rubber, still);
      kit.beam([x, y + 9.4, k * 15], a, 3, 3, kit.frame, still);
    }
    set.add(still);
    kit.weld(still, false);
    const swing = lever(kit, set, start, { axle: AXLE, bone: shin, reach: 37, on: 'back', skin: SHIN.back, arms: [-24, 24] });
    const raise = stackBeside(kit, set, -12, -50);
    return {
      update(P) {
        swing.move(P);
        raise(swing.turned(P) * LIFT);
      },
    };
  },
  open: { yaw: 28, pitch: 9 },
  travel: ankle,
  arcs: [kneeOf],
  marks: [atHead, atKnee, (P, _l, _h, s) => P.legs[s].heel],
  faults: { upright: { at: (P) => [P.neck], r: 13, view: SIDE }, short },
};

/* ---------- lying, and standing on one leg ---------- */

const FLAT_AXLE: V3 = [-43, 64, 0];
const over = holding(OVER);
/** the bar the hands stay on, whatever the hips do */
const FLAT_GRIP: V3 = [87.3, 43.9, 24.5];
const lyingCurl: Lift3D = {
  ...over,
  hold: (P) => over.palms(nudge(P, [FLAT_GRIP[0] - P.arms.R.h[0], FLAT_GRIP[1] - P.arms.R.h[1], 0])),
  build(kit, set, start) {
    const still = new Group();
    // two pads that peak under the hips: the thighs on one, the trunk on the other
    padFrom(kit, still, [-37, 57.6, 0], [-1, 54.8, 0], 34);
    padFrom(kit, still, [1, 54.8, 0], [50, 50.4, 0], 32);
    const SPINE = 40;
    kit.beam([-32, SPINE, 0], [60, SPINE, 0], 7, 7, kit.frame, still);
    for (const [x, top] of [
      [-28, 47],
      [-8, 45],
      [10, 45],
      [42, 42],
    ])
      kit.beam([x, SPINE, 0], [x, top, 0], 6, 6, kit.frame, still);
    for (const x of [-24, 46]) kit.beam([x, 3, 0], [x, SPINE, 0], 7, 7, kit.frame, still);
    base(kit, still, -40, 58, [56, 50]);
    kit.beam([-32, SPINE, -24], [-32, SPINE, 24], 5, 5, kit.frame, still);
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k]);
      kit.beam([-32, SPINE, 24 * k], at(FLAT_AXLE, 24 * k), 5, 4, near(kit.frame, 0.4), still);
    }
    // the handles, out ahead of the pad
    const h = FLAT_GRIP;
    kit.beam([60, SPINE, 0], [h[0], h[1], 0], 5, 5, kit.frame, still);
    kit.rod(at(h, -34), at(h, 34), 1.6, kit.rubber, still);
    for (const k of [-1, 1]) kit.ball(at(h, 34 * k), 1.95, kit.rubber, still);
    set.add(still);
    kit.weld(still, false);
    const swing = lever(kit, set, start, { axle: FLAT_AXLE, bone: shin, reach: 38, on: 'back', skin: SHIN.back, arms: [-24, 24] });
    const raise = stackBeside(kit, set, 6, -48, 112);
    return {
      update(P) {
        swing.move(P);
        raise(swing.turned(P) * LIFT);
      },
    };
  },
  open: { yaw: 14, pitch: 13 },
  more: [{ id: 'behind', label: 'Behind', yaw: -48, pitch: 16 }],
  travel: ankle,
  arcs: [kneeOf],
  marks: [atHead, (P, _l, _h, s) => P.legs[s].heel, atKnee],
  faults: { hips: { at: (P) => [P.hip], r: 13, view: SIDE }, short },
};

const STAND_AXLE: V3 = [1.6, 58, 0];
const UP: V3 = [0, 1, 0];
const standingCurl: Lift3D = {
  ...holding(() => UP),
  hold: holding(() => UP).palms,
  one: 'R',
  build(kit, set, start) {
    const still = new Group();
    const MAST = 44;
    kit.beam([MAST, 3, 0], [MAST, 130, 0], 7, 7, kit.frame, still);
    base(kit, still, -24, 60, [44, 56]);
    // what the chest leans on, and what the working thigh stays against
    const { u, f } = start.thorax;
    const chest = madd(madd(start.hip, u, 35), f, 16.4);
    pad(kit, still, chest, [-f[0], -f[1], 0], 26, 22);
    kit.beam([MAST, chest[1] - 3, 0], madd(chest, f, 9), 5, 5, kit.frame, still);
    pad(kit, still, [8.6, 73, 9], [-1, 0.02, 0], 14, 15, 6);
    kit.beam([MAST, 73, 0], [17, 73, 9], 4.4, 4.4, kit.frame, still);
    // the handles
    const h = start.arms.R.h;
    for (const k of [-1, 1]) {
      const grip = at(h, k * h[2]);
      kit.beam([MAST, h[1] - 9, 0], add(grip, [0, -9, 0]), 4, 4, kit.frame, still);
      kit.rod(add(grip, [0, -9, 0]), add(grip, [0, 9, 0]), 1.6, kit.rubber, still);
      kit.ball(add(grip, [0, 9, 0]), 1.95, kit.rubber, still);
    }
    // the riser under the standing foot, and the axle's arm
    step(kit, still, [16, 8, -15], 34, 19);
    const near = kit.screen([0, 0, 1]);
    kit.beam([MAST, 58, 0], [MAST, 58, 23], 4.4, 4.4, near(kit.frame, 0.4), still);
    kit.beam([MAST, 58, 23], at(STAND_AXLE, 23), 4.4, 4, near(kit.frame, 0.4), still);
    set.add(still);
    kit.weld(still, false);
    const swing = lever(kit, set, start, { axle: STAND_AXLE, bone: shin, reach: 36, on: 'back', skin: SHIN.back, mid: 9, half: 9, r: 4.6, arms: [21] });
    return { update: swing.move };
  },
  open: { yaw: -16, pitch: 7 },
  travel: (P) => P.legs.R.ankle,
  arcs: [kneeOf],
  marks: [(P) => P.legs.R.ankle, atKnee, atHip],
  faults: { swing: { at: (P) => [P.legs.R.knee], r: 10, view: SIDE }, short: { at: (P) => [P.legs.R.ankle], r: 10, arc: 'knee', view: SIDE } },
};

export const LIFTS: Record<string, Lift3D> = {
  'leg-extension': extension,
  'seated-leg-curl': seatedCurl,
  'lying-leg-curl': lyingCurl,
  'standing-leg-curl': standingCurl,
};
