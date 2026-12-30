import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { at, base, loaded, padFrom, stackBeside } from './machines';
import { atElbow, atHead, both } from './parts';
import { axleFor, elbows, grip, housing, stool, swung, type Axle } from './swings';

/** Rows with the chest on a pad: two arms at once, one at a time, and standing over a lever. */

const SIDE = { yaw: 8, pitch: 5 };
const UP: V3 = [0, 1, 0];
const travel: Lift3D['travel'] = (P) => P.arms.R.h;
const off = { at: (P) => [P.neck], r: 13, view: SIDE } satisfies Lift3D['faults'][string];
const eachHand = { at: (P) => both((s) => P.arms[s].h), r: 9, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];

/** A pad the chest leans on, `from` to `to` cm up the trunk from the hips; gives the way to points on it: so far up, and so far ahead of the trunk's middle. */
function chestPad(kit: Kit, g: Group, { hip, thorax: { u, f } }: Pose, from: number, to: number, wide = 24) {
  const on = (up: number, ahead: number): V3 => madd(madd(hip, u, up), f, ahead);
  padFrom(kit, g, on(from, 14.4), on(to, 17), wide);
  kit.beam(on(from + 5, 25.6), on(to - 5, 27.4), 5, 5, kit.frame, g);
  return on;
}

/* ---------- seated, with both arms: levers hung from above ---------- */

const REACH: V3 = [65, 82, 18];
const hung = axleFor([50, 192, 28], REACH, [24, 83, 21]);
const rowArms = swung(hung, REACH, UP);
const row: Lift3D = {
  ...rowArms,
  open: { yaw: 34, pitch: 9 },
  more: [{ id: 'behind', label: 'Behind', yaw: -48, pitch: 10 }],
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 52, -26, 92, [52, 60]);
    const on = chestPad(kit, still, start, 22, 48);
    const { hub } = hung;
    const mast = 92;
    kit.beam([mast, 3, 0], [mast, hub[1] + 5, 0], 8, 8, kit.screen([1, 0, 0])(kit.frame, 0.3), still);
    kit.beam([mast, on(35, 27)[1], 0], on(35, 27), 5, 5, kit.frame, still);
    kit.beam([mast, hub[1] + 5, 0], [hub[0], hub[1] + 5, 0], 7, 6, kit.frame, still);
    kit.beam([hub[0], hub[1] + 4, -29], [hub[0], hub[1] + 4, 29], 6, 6, kit.frame, still);
    for (const k of [-1, 1]) housing(kit, still, hub, 28 * k);
    set.add(still);
    kit.weld(still, false);
    const move = rowArms.arms(kit, set, (g, k, near) => {
      const h = at(REACH, k * REACH[2]);
      kit.beam(at(hub, k * 28), add(h, [0, 12, 0]), 5, 4, near(kit.frame, 0.4), g);
      grip(kit, g, h, [0, -1, 0], 14, 9);
    });
    const raise = stackBeside(kit, set, 112, 0, 124, 180);
    return {
      update(P) {
        move(P);
        raise(rowArms.turned(P) * 1.6);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, atElbow, 'low'],
  faults: { chest: off, short: eachHand },
  wide: [[112, 124, 0], [50, 200, 0]],
};

/* ---------- one arm at a time ---------- */

const AHEAD: V3 = [65, 45, 19];
const single = axleFor([98, 132, 32], AHEAD, [22, 78, 25]);
const oneArm = swung(single, AHEAD, UP, { rest: 'L' });
const sagittal: Lift3D = {
  ...oneArm,
  one: 'R',
  open: { yaw: 24, pitch: 10 },
  more: [{ id: 'behind', label: 'Behind', yaw: -48, pitch: 12 }],
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 52, -26, 98, [52, 72]);
    const on = chestPad(kit, still, start, 22, 48, 22);
    const { hub } = single;
    kit.beam([hub[0], 3, 0], [hub[0], hub[1], 0], 8, 8, kit.screen([1, 0, 0])(kit.frame, 0.3), still);
    kit.beam([hub[0], on(35, 27)[1], 0], on(35, 27), 5, 5, kit.frame, still);
    kit.beam(at(hub, -33), at(hub, 33), 6, 6, kit.frame, still);
    for (const k of [-1, 1]) housing(kit, still, hub, 33 * k);
    set.add(still);
    kit.weld(still, false);
    const move = oneArm.arms(kit, set, (g, k, near) => {
      const h = at(AHEAD, k * AHEAD[2]);
      kit.beam(at(hub, k * 32), add(h, [0, 12, 0]), 5, 4, near(kit.frame, 0.4), g);
      grip(kit, g, h, [0, -1, 0], 14, 9);
    });
    const raise = stackBeside(kit, set, 118, 0, 124, 180);
    return {
      update(P) {
        move(P);
        raise(oneArm.turned(P) * 0.9);
      },
    };
  },
  travel,
  arcs: [{ ...elbows[0], label: 'Elbow bend' }],
  marks: [atHead, (P) => P.arms.R.e, 'low'],
  faults: {
    flare: { at: (P) => [P.arms.R.e], r: 10, view: { yaw: 40, pitch: 40 } },
    twist: { at: (P) => [P.neck], r: 13, view: { yaw: 60, pitch: 30 } },
    short: { at: (P) => [P.arms.R.h], r: 10, arc: 'elbow', view: SIDE },
  },
  wide: [[118, 124, 0], [98, 138, 0]],
};

/* ---------- standing, over a lever ---------- */

/** low down behind the feet, where the lift's path has it (the drawing's axle is out in front, on a lever that grows) */
const HEEL: Axle = { hub: [-75, 14, 32], along: [0, 0, 1] };
const DOWN: V3 = [23, 61, 25];
const tArms = swung(HEEL, DOWN, [1, -0.08, 0]);
const supported: Lift3D = {
  ...tArms,
  open: { yaw: 26, pitch: 9 },
  more: [{ id: 'behind', label: 'Behind', yaw: -48, pitch: 12 }],
  build(kit, set, start) {
    const still = new Group();
    const { hub } = HEEL;
    base(kit, still, hub[0], 46, [76, 50]);
    for (const k of [-1, 1]) {
      kit.beam([hub[0], 3, 32 * k], at(hub, 32 * k), 6, 5, kit.frame, still);
      housing(kit, still, hub, 32 * k);
    }
    // a tread under each foot
    for (const k of [-1, 1]) kit.box([1, 0.25, 17 * k], [44, 0.5, 24], 0.2, kit.rubber, still);
    const on = chestPad(kit, still, start, 6, 46, 26);
    kit.beam([46, 3, 0], on(26, 30), 7, 7, kit.frame, still);
    set.add(still);
    kit.weld(still, false);
    const END: V3 = [75, 25, 0];
    const move = tArms.arms(kit, set, (g, k, near) => {
      const frame = near(kit.frame, 0.35);
      kit.beam(at(hub, k * 32), at(END, k * 32), 6, 4, frame, g);
      kit.rod(at(END, 0), at(END, k * 32), 2.4, kit.steel, g);
      // up from the lever to a grip beside the ribs
      const h = at(DOWN, k * DOWN[2]);
      kit.beam([30, 21, 32 * k], [26, 61, 32 * k], 4.4, 4, frame, g);
      kit.beam([26, 61, 32 * k], add(h, [10, -0.8, 0]), 4, 3.4, frame, g);
      grip(kit, g, h, [-1, 0.08, 0], 10, 8);
      if (k > 0) loaded(kit, g, END, 37, { from: 32 });
    });
    return { update: move };
  },
  travel,
  arcs: elbows,
  marks: [atHead, atElbow, 'low'],
  faults: { chest: off, short: eachHand },
  // (the head, as the chest comes up off the pad)
  frame: [[18, 168, 0]],
};

export const LIFTS: Record<string, Lift3D> = {
  'machine-row': row,
  'sagittal-row': sagittal,
  'chest-supported-t-bar-row': supported,
};
