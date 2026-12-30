import { Group } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { add, madd, mix3, neg, norm, rot, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { foot, step } from './benches';
import { holding, OVER } from './cables';
import { at, backrest, base, footplate, kneeOf, loaded, riding, yoke } from './machines';
import { atHead, atHip, atKnee, both } from './parts';

/** Squat machines: a hack squat's sled, the levers of the pendulum and the V-squat, and a belt squat. */

const Z: V3 = [0, 0, 1];
const SIDE = { yaw: 4, pitch: 4 };
const knees = { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'knee', view: SIDE } satisfies Lift3D['faults'][string];
const heels = { at: (P) => both((s) => P.legs[s].heel), r: 8, view: SIDE } satisfies Lift3D['faults'][string];
/** level with the hips, out past them: where a squat's path is drawn */
const hips = (P: Pose): V3 => at(P.hip, 21);

/** Handles that run forward past the shoulders, held with the thumbs toward the lifter. */
const forward = holding((P) => neg(P.thorax.f));
/** Each a grip along the way the chest faces, on a bend up over the shoulder to the pads' frame. */
function grips(kit: Kit, g: Group, P: Pose, spot: (up: number, ahead: number, z: number) => V3, shoulder: number) {
  const { f } = P.thorax;
  for (const s of SIDES) {
    const k = s === 'R' ? 1 : -1;
    const h = P.arms[s].h;
    const [back, front] = [madd(h, f, -7), madd(h, f, 7)];
    kit.rod(back, front, 1.6, kit.rubber, g);
    kit.ball(front, 1.95, kit.rubber, g);
    const top = spot(11.4, shoulder, k * 20.5);
    kit.rod(back, top, 1.3, kit.steel, g, 14);
    kit.ball(back, 1.6, kit.steel, g);
    kit.beam(top, spot(11.4, shoulder, k * 14), 3, 3, kit.frame, g);
  }
}

/* ---------- hack squat ---------- */

const HACK = { top: [0, 92, 0] as V3, lean: -40 };
const hackSquat: Lift3D = {
  ...forward,
  hold: forward.palms,
  build(kit, set, start) {
    const { u, f } = start.thorax;
    // the rails, behind the back pad and up along the way it slides
    const RAIL = 19;
    const rail = (up: number, z: number) => at(madd(madd(HACK.top, u, up), f, -28.5), z);
    const still = new Group();
    const [low, high] = [-48, 66];
    for (const k of [-1, 1]) {
      kit.rod(rail(low, k * RAIL), rail(high, k * RAIL), 1.9, kit.steel, still, 20);
      const [a, b] = [rail(low, k * RAIL), rail(high, k * RAIL)];
      kit.beam([a[0], 3, a[2]], a, 5, 5, kit.frame, still);
      kit.beam([b[0], 3, b[2]], b, 6, 6, kit.frame, still);
      kit.beam([b[0], 3, b[2]], [44, 3, b[2]], 5, 5, kit.frame, still);
    }
    const [a, b] = [rail(low, 0), rail(high, 0)];
    kit.beam(at(a, -RAIL), at(a, RAIL), 5, 5, kit.frame, still);
    kit.beam(at(b, -RAIL), at(b, RAIL), 5, 5, kit.frame, still);
    foot(kit, still, b[0], 66);
    step(kit, still, [34, 4, 0], 54, 68);
    footplate(kit, still, [34, 4, 0], [0, 1, 0], 54, 68);
    set.add(still);
    kit.weld(still, false);

    const { g, move } = riding(set, start, (P) => [P.hip, u]);
    const on = backrest(kit, g, start, -3, 62, 34);
    grips(kit, g, start, yoke(kit, g, start, on), 0);
    for (const up of [6, 50]) {
      const c = madd(madd(start.hip, u, up), f, -28.5);
      kit.beam(at(c, -RAIL), at(c, RAIL), 5, 5, kit.frame, g);
      kit.beam(c, on(up, 10), 4, 4, kit.frame, g);
      for (const k of [-1, 1]) kit.beam(at(madd(c, u, -5), k * RAIL), at(madd(c, u, 5), k * RAIL), 6.2, 6.2, kit.iron, g);
    }
    loaded(kit, g, madd(madd(start.hip, u, 22), f, -28.5), RAIL + 9, { r: 20, count: 2, from: 2 });
    kit.beam(madd(madd(start.hip, u, 6), f, -28.5), madd(madd(start.hip, u, 50), f, -28.5), 5, 5, kit.frame, g);
    kit.weld(g);
    return { update: move };
  },
  open: { yaw: 34, pitch: 7 },
  travel: hips,
  arcs: [kneeOf],
  marks: [atHead, atKnee, (P, _l, _h, s) => P.legs[s].ankle],
  faults: { half: knees, cave: { at: knees.at, r: 10, view: { yaw: 78, pitch: 6 } } },
};

/* ---------- pendulum and V-squat: the back pad on a lever ---------- */

interface Lever {
  pivot: V3;
  /** the platform: the middle of its top, and its slope, degrees */
  plate: V3;
  slope: number;
  /** what the lever carries */
  arms: (kit: Kit, g: Group, start: Pose, on: (up: number, behind: number) => V3) => void;
  /** what it hangs on */
  stand: (kit: Kit, g: Group) => void;
}

const lever = ({ pivot, plate, slope, arms, stand }: Lever): Pick<Lift3D, 'build' | 'grip' | 'hold'> => ({
  grip: forward.grip,
  hold: forward.palms,
  build(kit, set, start) {
    const still = new Group();
    const out = rot([0, 1, 0], Z, slope);
    footplate(kit, still, plate, out, 58, 62);
    const ahead = rot([1, 0, 0], Z, slope);
    for (const by of [-20, 20]) {
      const top = madd(madd(plate, ahead, by), out, -3);
      kit.box([top[0], top[1] / 2, 0], [6, top[1], 54], 0.8, kit.frame, still);
    }
    stand(kit, still);
    set.add(still);
    kit.weld(still, false);

    const { g, move } = riding(set, start, (P) => [pivot, sub(P.hip, pivot)]);
    const on = backrest(kit, g, start, -3, 60, 32);
    grips(kit, g, start, yoke(kit, g, start, on), 0);
    arms(kit, g, start, on);
    kit.weld(g);
    return { update: move };
  },
});

const PENDULUM: V3 = [-104, 76, 0];
const pendulum: Lift3D = {
  ...lever({
    pivot: PENDULUM,
    plate: madd([21, 13, 0], rot([1, 0, 0], Z, 12), 6),
    slope: 12,
    stand(kit, g) {
      for (const k of [-1, 1]) {
        kit.beam([PENDULUM[0], 3, 28 * k], at(PENDULUM, 28 * k), 7, 6, kit.frame, g);
        kit.beam([PENDULUM[0] - 40, 3, 28 * k], [48, 3, 28 * k], 6, 6, kit.frame, g);
        kit.beam([PENDULUM[0] + 34, 3, 28 * k], add(at(PENDULUM, 28 * k), [2, -12, 0]), 5, 5, kit.frame, g);
      }
      for (const x of [PENDULUM[0] - 40, 48]) foot(kit, g, x, 66);
      kit.rod(at(PENDULUM, -33), at(PENDULUM, 33), 2.4, kit.steel, g, 20);
    },
    arms(kit, g, start, on) {
      const to = on(30, 11);
      kit.beam(PENDULUM, to, 7, 7, kit.frame, g);
      kit.beam(madd(PENDULUM, sub(to, PENDULUM), 0.62), on(8, 11), 5, 5, kit.frame, g);
      kit.rod(at(PENDULUM, -8), at(PENDULUM, 8), 5, kit.iron, g, 28);
      // the weights hang out behind, and swing up as the lifter sinks
      const hub = madd(PENDULUM, norm(sub(PENDULUM, to)), 27);
      kit.beam(PENDULUM, hub, 7, 7, kit.frame, g);
      loaded(kit, g, hub, 6, { r: 15, count: 2, from: 0 });
    },
  }),
  open: { yaw: 30, pitch: 7 },
  travel: hips,
  arcs: [kneeOf],
  marks: [atKnee, atHead, (P, _l, _h, s) => P.legs[s].heel],
  faults: { short: knees, feet: { at: (P) => both((s) => P.legs[s].ankle), r: 9, arc: 'knee', view: SIDE } },
  wide: [[-118, 70, 0]],
};

const VSQUAT: V3 = [-128, 78, 0];
const ARM = 40;
const vSquat: Lift3D = {
  ...lever({
    pivot: VSQUAT,
    plate: madd([24, 13, 0], rot([1, 0, 0], Z, 8), 4),
    slope: 8,
    stand(kit, g) {
      for (const k of [-1, 1]) {
        kit.beam([VSQUAT[0], 3, ARM * k], at(VSQUAT, ARM * k), 7, 6, kit.frame, g);
        kit.beam([VSQUAT[0] - 8, 3, ARM * k], [50, 3, ARM * k], 6, 6, kit.frame, g);
        kit.beam([VSQUAT[0] + 34, 3, ARM * k], add(at(VSQUAT, ARM * k), [2, -12, 0]), 5, 5, kit.frame, g);
      }
      for (const x of [VSQUAT[0], 50]) foot(kit, g, x, 2 * ARM + 12);
      kit.beam([VSQUAT[0], 66, -ARM], [VSQUAT[0], 66, ARM], 5, 5, kit.frame, g);
    },
    arms(kit, g, start, on) {
      // two long arms, from the pivots behind to either side of the shoulder pads, with the weights on them
      const to = on(50, 11);
      for (const k of [-1, 1]) {
        kit.beam(at(VSQUAT, k * ARM), at(to, k * ARM), 6, 6, kit.frame, g);
        kit.rod(at(VSQUAT, k * (ARM - 5)), at(VSQUAT, k * (ARM + 5)), 4.4, kit.iron, g, 28);
      }
      kit.beam(at(to, -ARM), at(to, ARM), 6, 6, kit.frame, g);
      loaded(kit, g, mix3(VSQUAT, to, 0.66), ARM + 5, { r: 21, count: 1, from: ARM });
    },
  }),
  open: { yaw: 42, pitch: 8 },
  more: [{ id: 'square', label: 'Side on', yaw: 0, pitch: 4 }],
  travel: hips,
  arcs: [kneeOf],
  marks: [atKnee, (P, _l, _h, s) => P.legs[s].heel, atHead],
  faults: { heels, short: knees },
  wide: [[-130, 60, 0]],
};

/* ---------- belt squat ---------- */

const FLOOR = 16;
const HOLD: V3 = [42, 118, 20];
const HINGE: V3 = [-102, 24, 0];
const over = holding(OVER);
/** the belt's clip, hanging from the front of it, and the end of the lever it's hooked to */
const clip = (P: Pose): V3 => add(P.hip, [6, -27, 0]);
const hook = (P: Pose): V3 => add(clip(P), [-2, -8, 0]);
const beltSquat: Lift3D = {
  ...over,
  hold: over.palms,
  build(kit, set, start) {
    const still = new Group();
    for (const s of SIDES) {
      const k = s === 'R' ? 1 : -1;
      step(kit, still, [8, FLOOR, 27 * k], 62, 24);
      kit.beam([52, 1, HOLD[2] * k], [52, HOLD[1], HOLD[2] * k], 5, 5, kit.frame, still);
      kit.beam([52, HOLD[1], HOLD[2] * k], at(HOLD, HOLD[2] * k), 4, 4, kit.frame, still);
    }
    // (two handles, not one bar: folding forward brings the face down between them)
    for (const k of [-1, 1]) {
      kit.rod(at(HOLD, 12 * k), at(HOLD, 30 * k), 1.6, kit.rubber, still);
      for (const z of [12, 30]) kit.ball(at(HOLD, z * k), 1.95, kit.rubber, still);
    }
    kit.beam([52, 60, -HOLD[2]], [52, 60, HOLD[2]], 4, 4, kit.frame, still);
    base(kit, still, HINGE[0], 52, [50, 60]);
    kit.beam([HINGE[0], 3, -7], [HINGE[0], HINGE[1] + 3, -7], 6, 4, kit.frame, still);
    kit.beam([HINGE[0], 3, 7], [HINGE[0], HINGE[1] + 3, 7], 6, 4, kit.frame, still);
    kit.rod(at(HINGE, -11), at(HINGE, 11), 2.2, kit.steel, still, 20);
    set.add(still);
    kit.weld(still, false);

    const { g, move } = riding(set, start, (P) => [HINGE, sub(hook(P), HINGE)]);
    const end = hook(start);
    kit.beam(HINGE, end, 6, 6, kit.frame, g);
    loaded(kit, g, mix3(HINGE, end, 0.4), 5, { r: 16, count: 2, from: 0 });
    kit.weld(g);

    // the belt: a wide band round the hips, a strap down from its front to the clip
    const belt = kit.cuff(16, 7.4);
    set.add(belt);
    const strap = kit.cableLine(set, 1.5, kit.rubber);
    const link = kit.cableLine(set, 0.8, kit.steel);
    const ring = new Group();
    kit.hoop([0, 0, 0], 2.4, 0.6, kit.steel, ring);
    kit.weld(ring);
    set.add(ring);
    return {
      update(P) {
        move(P);
        const { u, f } = P.pelvis;
        const tip = norm(madd(u, f, 0.12));
        const mid = madd(madd(P.hip, u, 8.4), f, 3.6);
        lay(belt, mid, tip, neg(f));
        belt.scale.set(1.03, 0.68, 1);
        const buckle = madd(madd(mid, f, 11.6), u, -3);
        strap(buckle, add(clip(P), [0, 2, 0]));
        ring.position.set(...clip(P));
        link(add(clip(P), [0, -2, 0]), hook(P));
      },
    };
  },
  open: { yaw: 36, pitch: 7 },
  more: [{ id: 'square', label: 'Side on', yaw: 0, pitch: 4 }],
  travel: hips,
  arcs: [kneeOf],
  marks: [atHip, atHead, (P: Pose, _l: Pose, _h: Pose, s: Side) => P.arms[s].h],
  faults: { fold: { at: (P) => [P.neck], r: 13, view: SIDE }, high: knees },
  frame: [[54, 118, 0]],
};

export const LIFTS: Record<string, Lift3D> = {
  'hack-squat': hackSquat,
  'pendulum-squat': pendulum,
  'machine-v-squat': vSquat,
  'belt-squat': beltSquat,
};
