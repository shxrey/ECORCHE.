import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { bulk, holding, OVER, tower } from './cables';
import { at, backrest, pad, padFrom, riding, stackBeside } from './machines';
import { atHead, beside, both } from './parts';
import { elbows, grip, housing, stool, swung, type Axle } from './swings';

/** Machines that are pulled down: the assisted pull-up, and the pullover. */

const SIDE = { yaw: 8, pitch: 5 };

/* ---------- assisted pull-up ---------- */

const BAR = 226;
const MAST = 66;
/** the links that carry the knee pad: how long, and how high they turn */
const LINK = 58;
const PIVOT = 92;
/** where the pad is with its top so high */
const padAt = (y: number): V3 => [MAST - 4 - Math.sqrt(LINK ** 2 - (y - PIVOT) ** 2), y, 0];
/** the top of the pad, under the knees */
const under = (P: Pose) => padAt(P.legs.R.knee[1] - 6);
const over = holding(OVER);
const pullUp: Lift3D = {
  ...over,
  bend: true,
  hold: over.palms,
  open: { yaw: -34, pitch: 8 },
  more: [{ id: 'front', label: 'Front', yaw: 80, pitch: 4 }],
  build(kit, set, start) {
    const still = new Group();
    const { raise } = tower(kit, still, { x: MAST, top: BAR + 14, wide: 24, from: [1, 0, 0] });
    const steel = kit.screen([1, 0, 0])(kit.steel, 0.14);
    kit.beam([-34, 3, -36], [MAST, 3, -36], 6, 5, kit.frame, still);
    kit.beam([-34, 3, 36], [MAST, 3, 36], 6, 5, kit.frame, still);
    kit.beam([-34, 3, -39], [-34, 3, 39], 6, 5, kit.frame, still);
    for (const k of [-1, 1]) {
      // an arm each side reaches back over the lifter, with a grip turned in
      kit.beam([MAST, BAR + 2, 20 * k], [MAST, BAR + 2, 50 * k], 6, 5, kit.frame, still);
      kit.beam([MAST, BAR + 2, 48 * k], [-2, BAR, 48 * k], 5, 4.4, kit.screen([0, 0, k])(kit.frame, 0.4), still);
      grip(kit, still, [0, BAR, 33 * k], [0, 0, -k], 14, 9);
    }
    set.add(still);
    // the knee pad stays level on two pairs of links
    const plate = riding(set, start, (P) => [under(P), [1, 0, 0]]);
    const [x, y] = under(start);
    const g = plate.g;
    padFrom(kit, g, [x - 38, y, 0], [x + 6, y, 0], 40);
    kit.beam([x - 26, y - 10.4, 0], [x + 4, y - 10.4, 0], 5, 5, kit.frame, g);
    kit.beam([x + 2, y - 11, -17], [x + 2, y - 11, 17], 5, 5, kit.frame, g);
    kit.beam([x + 2, y - 11, 0], [x + 2, y - 27, 0], 5, 5, kit.frame, g);
    kit.weld(g);
    const links = [-11, -27].map((down) => {
      const end = (P: Pose): V3 => add(under(P), [2, down, 0]);
      const root: V3 = [MAST - 2, PIVOT + down, 0];
      const link = riding(set, start, (P) => [root, sub(end(P), root)]);
      const to = end(start);
      kit.beam(root, to, 5, 4, kit.frame, link.g);
      for (const p of [root, to]) kit.rod(at(p, -3.4), at(p, 3.4), 3, kit.iron, link.g, 24);
      kit.weld(link.g);
      return link;
    });
    for (const down of [-11, -27]) kit.beam([MAST - 2, PIVOT + down, -20], [MAST - 2, PIVOT + down, 20], 5, 5, kit.frame, still);
    kit.pulley([MAST, BAR + 7, 0], 4, still, steel);
    kit.weld(still, false);
    const up = kit.cableLine(set);
    // the stack is what helps: it comes down as the lifter goes up
    const top = 64;
    return {
      update(P) {
        plate.move(P);
        for (const l of links) l.move(P);
        up(raise(Math.max(0, top - (under(P)[1] - y))), [MAST, BAR + 6, 0]);
      },
    };
  },
  travel: (P) => P.neck,
  arcs: elbows,
  marks: [(P, _l, _h, s) => P.arms[s].h, atHead, (P, _l, _h, s) => P.legs[s].knee],
  faults: {
    half: { at: (P) => both((s) => P.arms[s].e), r: 9, arc: 'elbow', view: SIDE },
    drop: { at: (P) => [P.hip], r: 14, always: true },
  },
  solid: bulk(MAST, BAR + 14, 0, 24),
  frame: [[MAST, BAR + 14, 0], [MAST, 0, 0]],
};

/* ---------- pullover ---------- */

const SHOULDER: Axle = { hub: [-1, 103, 0], along: [0, 0, -1] };
const BEHIND: V3 = [-35, 135, 21];
/** the elbow, where the arms start */
const ELBOW: V3 = [-3, 132, 26];
const OUT = 38;
const pullArms = swung(SHOULDER, BEHIND, [0, 0, -1]);
const pullover: Lift3D = {
  ...pullArms,
  open: { yaw: 34, pitch: 9 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 54, -44, 26, [96, 52]);
    const on = backrest(kit, still, start, 4, 56, 28);
    kit.beam([-24, 3, 0], on(30, 13), 6, 6, kit.frame, still);
    const { hub } = SHOULDER;
    kit.beam([-44, 3, -44], [-44, 3, 44], 6, 6, kit.frame, still);
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k]);
      kit.beam([-44, 3, 44 * k], [-44, hub[1], 44 * k], 6, 5, near(kit.frame, 0.4), still);
      kit.beam([-44, hub[1], 44 * k], at(hub, 44 * k), 5, 4.4, near(kit.frame, 0.4), still);
      housing(kit, still, hub, 44 * k, near(kit.iron, 0.3), 5.4);
    }
    set.add(still);
    kit.weld(still, false);
    const move = pullArms.arms(kit, set, (g, k, near) => {
      const frame = near(kit.frame, 0.3);
      const [h, e] = [at(BEHIND, k * OUT), at(ELBOW, k * OUT)];
      kit.beam(at(hub, k * OUT), e, 5, 4, frame, g);
      kit.beam(e, h, 5, 4, frame, g);
      // the bar across, half on each arm, and a pad for the back of each elbow
      kit.rod(at(BEHIND, 0), h, 1.6, kit.rubber, g);
      const face = add(ELBOW, [5.2, -4, 0]);
      pad(kit, g, at(face, k * 26), [-1, 0, 0], 15, 13, 5);
      kit.beam(at(add(face, [7, 0, 0]), k * 26), at(add(face, [7, 0, 0]), k * OUT), 4, 4, frame, g);
      kit.beam(at(add(face, [7, 0, 0]), k * OUT), at(madd(hub, [0, 1, 0], 16), k * OUT), 4, 3.6, frame, g);
    });
    const raise = stackBeside(kit, set, -70, 0, 124, 0);
    return {
      update(P) {
        move(P);
        raise(pullArms.turned(P) * 0.22);
      },
    };
  },
  travel: beside(30),
  arcs: [{ id: 'lift', label: 'Arm lift', at: (P, s) => [madd(P.arms[s].s, [0, -1, 0], 30), P.arms[s].s, P.arms[s].e], r: 17, tag: (P, s) => add(P.arms[s].s, [24, -16, s === 'R' ? 6 : -6]) }],
  marks: [(P, _l, _h, s) => P.shoulder[s], 'high', 'low'],
  faults: {
    fault: { at: (P) => both((s) => P.arms[s].e), r: 9, arc: 'lift', view: SIDE },
    short: { at: (P) => both((s) => P.arms[s].e), r: 9, arc: 'lift', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'assisted-pull-up': pullUp,
  'machine-pullover': pullover,
};
