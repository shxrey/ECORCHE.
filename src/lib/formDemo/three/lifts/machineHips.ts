import { Group } from 'three';
import type { Pose, Side } from '../../body';
import { add, DEG, madd, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { crossBench, foot, step } from './benches';
import { holding, OVER } from './cables';
import { at, backrest, base, hipOpen, kneeOf, lever, padFrom, riding, roller, slab, stackBeside } from './machines';
import { atHead, atHip, atKnee, both, hipTag, lowBack } from './parts';

/** Machines for the hips: the glute-ham bench, the abduction chair, and three ways to drive the hips straight. */

const SIDE = { yaw: 6, pitch: 5 };
const UP: V3 = [0, 1, 0];
/** a hand moved to `to` on the right, and its mirror on the left */
const hands = (P: Pose, to: V3): Pose => nudge(P, [to[0] - P.arms.R.h[0], to[1] - P.arms.R.h[1], to[2] - P.arms.R.h[2]]);
const hipArc: Lift3D['arcs'][number] = { ...hipOpen, tag: hipTag };

/* ---------- glute-ham raise ---------- */

const GHD = 86;
const gluteHam: Lift3D = {
  open: { yaw: -26, pitch: 12 },
  grip: { bar: UP, open: { R: 'loose', L: 'loose' } },
  // the drawing folds the arms through each other: here one forearm lies over the other
  hold(P) {
    const by = (u: number, f: number): V3 => add(madd([0, 0, 0], P.thorax.u, u), madd([0, 0, 0], P.thorax.f, f));
    return nudge(nudge(P, by(-5, 1.5), ['R']), by(-14, -1.5), ['L']);
  },
  build(kit, set) {
    const g = new Group();
    // the round pad, just ahead of the knees
    const [x, y, r] = [11, 70, 10.5];
    kit.rod([x, y, -22], [x, y, 22], r, kit.pad, g, 40);
    for (const k of [-1, 1]) {
      kit.hoop([x, y, 21.8 * k], r - 0.1, 0.36, kit.stitch, g);
      kit.rod([x, y, 22 * k], [x, y, 23 * k], r - 1.4, kit.frame, g, 40);
    }
    kit.beam([x, 3, 0], [x, y - 8, 0], 8, 7, kit.frame, g);
    base(kit, g, -66, 50, [56, 60]);
    // the plate the feet push on, and a roller either side of the ankles
    const back = -51.6;
    slab(kit, g, [back, 78, 0], [1, 0, 0], [38, 2.4, 40]);
    slab(kit, g, [back + 0.2, 78, 0], [1, 0, 0], [35, 0.8, 37], kit.rubber);
    kit.beam([back - 5, 3, 0], [back - 5, 100, 0], 7, 6, kit.frame, g);
    const [over, under]: V3[] = [
      [-36, GHD + 8.8, 0],
      [-31.6, GHD - 7.8, 0],
    ];
    roller(kit, g, over, 19, 4.6);
    roller(kit, g, under, 19, 4.6);
    for (const k of [-1, 1]) {
      kit.beam([back - 5, 98.6, 23 * k], at(over, 23 * k), 3.6, 3.2, kit.frame, g);
      kit.beam([back - 5, 66, 23 * k], at(under, 23 * k), 3.6, 3.2, kit.frame, g);
    }
    for (const h of [98.6, 66]) kit.beam([back - 5, h, -24.6], [back - 5, h, 24.6], 4, 4, kit.frame, g);
    set.add(g);
    kit.weld(g, false);
    return { update() {} };
  },
  travel: (P) => P.neck,
  arcs: [{ ...kneeOf, tag: (P, s) => add(P.legs[s].knee, [-8, -20, 0]) }, hipArc],
  marks: [atHead, (P) => madd(P.waist, P.lumbar.f, -11), (P, _l, _h, s) => add(P.legs[s].knee, [0, -9, 0])],
  faults: {
    hips: { at: (P) => [P.hip], r: 14, arc: 'hip', view: { yaw: -8, pitch: 5 } },
    arch: { at: (P) => [lowBack(P)], r: 12, view: { yaw: -8, pitch: 5 } },
  },
  frame: [[11, 24, 0]],
};

/* ---------- hip abduction ---------- */

const CHAIR: V3 = [0, 61, 0];
/** how far a thigh is turned out from straight ahead, radians */
const spread = (P: Pose, s: Side) => Math.atan2((s === 'R' ? 1 : -1) * P.legs[s].dir[2], P.legs[s].dir[0]);
const BESIDE: V3 = [0, 53, 27];
const LIE: V3 = [0.8, 0.6, 0];
const abduction: Lift3D = {
  open: { yaw: 66, pitch: 20 },
  grip: { bar: LIE },
  // (the drawing's hands are where the thighs open to)
  hold: (P) => hands(P, BESIDE),
  build(kit, set, start) {
    const still = new Group();
    padFrom(kit, still, [-17, 50, 0], [19, 51.4, 0], 40);
    kit.beam([0, 3, 0], [0, 43, 0], 9, 9, kit.frame, still);
    base(kit, still, -40, 40, [56, 60]);
    // the back pad, which rocking back ends on
    const lean = -21 * DEG;
    const [u, f]: V3[] = [
      [Math.sin(lean), Math.cos(lean), 0],
      [Math.cos(lean), -Math.sin(lean), 0],
    ];
    const on = backrest(kit, still, { ...start, hip: CHAIR, thorax: { ...start.thorax, u, f } }, 2, 62);
    kit.beam([-4, 38, 0], on(12, 10.4), 5, 5, kit.frame, still);
    for (const k of [-1, 1]) {
      // the handles beside the seat
      const h = at(BESIDE, k * BESIDE[2]);
      const [a, b] = [madd(h, LIE, -8), madd(h, LIE, 7)];
      kit.rod(a, b, 1.6, kit.rubber, still);
      kit.ball(b, 1.95, kit.rubber, still);
      kit.beam([-7, 38, 0], [-7, 38, 27 * k], 3.6, 3.6, kit.frame, still);
      kit.beam([-7, 38, 27 * k], madd(a, LIE, -0.4), 3.4, 3.4, kit.frame, still);
      // what the arms turn on, right under the hip joints
      kit.beam([0, 36, 0], [0, 36, 9 * k], 7, 6, kit.frame, still);
      kit.rod([0, 31, 9 * k], [0, 40, 9 * k], 4, kit.iron, still, 24);
    }
    set.add(still);
    kit.weld(still, false);
    /** an arm for each leg, made with the thigh straight ahead */
    const arm = (s: Side) => {
      const k = s === 'R' ? 1 : -1;
      const g = new Group();
      g.position.set(0, 0, 9 * k);
      set.add(g);
      const OUT = 17.5;
      kit.beam([0, 34, 0], [34, 34, OUT * k], 6, 5, kit.frame, g);
      kit.beam([34, 7, OUT * k], [34, 66, OUT * k], 5, 5, kit.frame, g);
      // the pad outside the knee: made lying down, then stood up to face the thigh
      const stand = new Group();
      stand.rotation.x = (-k * Math.PI) / 2;
      kit.padAt([35, -5.9, k * 60.5], 24, 17, 6, stand);
      g.add(stand);
      kit.beam([34, 60.5, 12.4 * k], [34, 60.5, OUT * k], 5, 5, kit.frame, g);
      // and the rest under the foot
      slab(kit, g, [50, 9.9, 0], UP, [32, 2.4, 12]);
      slab(kit, g, [50, 10.1, 0], UP, [30, 0.8, 10], kit.rubber);
      kit.beam([34, 7, OUT * k], [48, 7, 0], 4, 3.4, kit.frame, g);
      kit.weld(g);
      return (P: Pose) => void (g.rotation.y = -k * spread(P, s));
    };
    const open = [arm('R'), arm('L')];
    const raise = stackBeside(kit, set, -50, -34, 128, 0);
    const from = spread(start, 'R');
    return {
      update(P) {
        for (const turn of open) turn(P);
        raise(((spread(P, 'R') - from) / DEG) * 0.6);
      },
    };
  },
  travel: (P) => P.legs.R.knee,
  arcs: [{ id: 'spread', label: 'Spread', at: (P) => [add(CHAIR, P.legs.R.dir), CHAIR, add(CHAIR, P.legs.L.dir)], r: 27, tag: () => [58, 61, 0] }],
  marks: [(P) => add(P.legs.R.knee, [0, 9, 0]), (P) => add(P.legs.L.knee, [0, 9, 0]), atHead],
  faults: {
    rock: { at: (P) => [P.neck], r: 14, view: { yaw: 20, pitch: 8 } },
    short: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'spread' },
  },
};

/* ---------- glute kickback ---------- */

const KICK: V3 = [0, 97, 0];
const post: V3 = [82, 0, 0];
const kickback: Lift3D = {
  open: { yaw: 14, pitch: 7 },
  more: [{ id: 'behind', label: 'Behind', yaw: -52, pitch: 9 }],
  one: 'R',
  grip: { bar: UP },
  build(kit, set, start) {
    const still = new Group();
    base(kit, still, -30, 88, [50, 58]);
    kit.beam([post[0], 3, 0], [post[0], 124, 0], 8, 8, kit.frame, still);
    step(kit, still, [8, 5, -14], 40, 22);
    // the chest pad
    const { u, f } = start.thorax;
    const on = (up: number, ahead: number) => madd(madd(start.hip, u, up), f, ahead);
    padFrom(kit, still, on(20, 14.4), on(50, 17), 26);
    kit.beam(on(35, 24), [post[0], 92, 0], 5, 5, kit.frame, still);
    // pads for the forearms, and handles ahead of them
    kit.beam([post[0], 100, -26], [post[0], 100, 26], 5, 5, kit.frame, still);
    for (const s of ['R', 'L'] as const) {
      const { e, h } = start.arms[s];
      const way = sub(h, e);
      const top = add(madd(e, way, 0.36), [0.9, -3.7, 0]);
      kit.padAt(top, 16, 10, 5, still, Math.atan2(way[1], way[0]) / DEG);
      const z = h[2];
      kit.beam([top[0] + 1, top[1] - 7, z], [post[0], 100, z], 3.6, 3.6, kit.frame, still);
      kit.rod(add(h, [0, -14, 0]), add(h, [0, 9, 0]), 1.6, kit.rubber, still);
      kit.ball(add(h, [0, 9, 0]), 1.95, kit.rubber, still);
    }
    // the axle, level with the hip, on a rail from the post
    const near = kit.screen([0, 0, 1]);
    const RAIL = 31;
    kit.beam([post[0], 88, 0], [post[0], 88, RAIL], 5, 5, kit.frame, still);
    kit.beam([post[0], 88, RAIL], [30, 88, RAIL], 5, 4, near(kit.frame, 0.25), still);
    kit.beam([30, 88, RAIL], at(KICK, RAIL), 5, 4, near(kit.frame, 0.25), still);
    set.add(still);
    kit.weld(still, false);
    const swing = lever(kit, set, start, { axle: KICK, bone: (P) => [P.legs.R.hip, P.legs.R.knee], reach: 35, on: 'back', skin: 4.8, mid: 10, half: 9, r: 4.6, arms: [26] });
    const raise = stackBeside(kit, set, 44, -52);
    return {
      update(P) {
        swing.move(P);
        raise(swing.turned(P) * 0.3);
      },
    };
  },
  travel: (P) => P.legs.R.knee,
  arcs: [hipArc],
  marks: [atKnee, atHip, atHead],
  faults: {
    arch: { at: (P) => [P.neck], r: 12, view: SIDE },
    short: { at: (P) => [P.legs.R.knee], r: 10, arc: 'hip', view: SIDE },
  },
};

/* ---------- hip thrust ---------- */

const EDGE: V3 = [-44, 45.5, 0];
/** what the pad's arms turn on: the backrest's edge, as the lifter does (the circle its way fits best) */
const HUB: V3 = [-45, 45.5, 0];
/** The middle of the pad in the crease of the hips, a little up the belly while the thighs are up against it. */
const crease = (P: Pose): V3 => {
  const c = sub(madd(madd(P.hip, P.pelvis.f, 15.3), P.pelvis.u, 3 + 2.4 * (1 - sstep(25, 48, P.hip[1]))), HUB);
  return madd(HUB, c, 50.8 / Math.hypot(...c));
};
const over = holding(OVER);
const thrust: Lift3D = {
  open: { yaw: 27, pitch: 10 },
  ...over,
  hold(P) {
    const c = crease(P);
    return over.palms(hands(P, [c[0], c[1], 26]));
  },
  build(kit, set, start) {
    const still = new Group();
    crossBench(kit, still, EDGE[0] - 13, EDGE[1], { wide: 56, deep: 26 });
    kit.beam([-78, 3, 0], [24, 3, 0], 7, 6, kit.frame, still);
    foot(kit, still, 24, 60);
    for (const k of [-1, 1]) {
      kit.beam([HUB[0], 3, 33 * k], [HUB[0], 41, 33 * k], 6, 4.4, kit.frame, still);
      kit.rod(at(HUB, 30.5 * k), at(HUB, 35.5 * k), 4.8, kit.iron, still, 28);
    }
    kit.beam([HUB[0], 3, -35], [HUB[0], 3, 35], 6, 6, kit.frame, still);
    set.add(still);
    kit.weld(still, false);
    // the hip pad on its two arms, with a grip at each end
    const { g, move } = riding(set, start, (P) => [HUB, sub(crease(P), HUB)]);
    const c = crease(start);
    roller(kit, g, c, 17.4, 5.5);
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k]);
      kit.beam(at(HUB, 34 * k), at(c, 34 * k), 5, 3.4, near(kit.frame, 0.35), g);
      kit.rod(at(c, 19 * k), at(c, 34 * k), 1.6, kit.rubber, g);
    }
    kit.weld(g);
    const raise = stackBeside(kit, set, -46, -62, 104);
    const from = c[1];
    return {
      update(P) {
        move(P);
        raise((crease(P)[1] - from) * 0.55);
      },
    };
  },
  travel: (P) => at(crease(P), 40),
  arcs: [hipArc],
  marks: [atHead, (P) => add(crease(P), [0, 7, 0]), (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -12)],
  faults: {
    feet: { at: (P) => both((s) => P.legs[s].ankle), r: 10, view: SIDE },
    half: { at: (P, s) => [P.legs[s].hip], r: 12, arc: 'hip', view: SIDE },
  },
  frame: [[-72, 46, 40], [88, 2, 18], [88, 2, -18]],
};

/* ---------- reverse hyperextension ---------- */

const EDGE_HIP: V3 = [0, 104, 0];
const reverse: Lift3D = {
  open: { yaw: 16, pitch: 9 },
  more: [{ id: 'behind', label: 'Behind', yaw: -50, pitch: 10 }],
  grip: { bar: UP },
  build(kit, set, start) {
    const still = new Group();
    padFrom(kit, still, [9.6, 92, 0], [58, 88.4, 0], 32, 8);
    kit.beam([14, 79.6, 0], [54, 77.6, 0], 6, 7, kit.frame, still);
    kit.beam([52, 3, 0], [52, 76, 0], 8, 8, kit.frame, still);
    kit.beam([52, 3, 0], [80, 3, 0], 7, 6, kit.frame, still);
    kit.beam([52, 72, -23], [52, 72, 23], 4, 4, kit.frame, still);
    for (const k of [-1, 1]) {
      const near = kit.screen([0, 0, k]);
      const h = start.arms.R.h;
      kit.beam([52, 72, 23 * k], [h[0], 72, 23 * k], 4, 4, kit.frame, still);
      kit.rod([h[0], 72, h[2] * k], [h[0], h[1] + 9, h[2] * k], 1.6, kit.rubber, still);
      kit.ball([h[0], h[1] + 9, h[2] * k], 1.95, kit.rubber, still);
      // a post each side holds the pendulum's axle in line with the hips
      kit.beam([0, 3, 32 * k], at(EDGE_HIP, 32 * k), 6, 4, near(kit.frame, 0.2), still);
      kit.beam([-14, 3, 32 * k], [80, 3, 32 * k], 6, 5, kit.frame, still);
      for (const x of [-14, 80]) kit.box([x, 2.8, 32 * k], [2.4, 5.6, 6.6], 0.8, kit.rubber, still);
    }
    kit.beam([80, 3, -32], [80, 3, 32], 6, 5, kit.frame, still);
    set.add(still);
    kit.weld(still, false);
    const swing = lever(kit, set, start, {
      axle: EDGE_HIP,
      bone: (P) => [P.legs.R.knee, P.legs.R.ankle],
      reach: 34,
      on: 'back',
      skin: 4.7,
      r: 4.6,
      arms: [-27, 27],
      // its weight, on a bar across in front of the knees
      more(g, end) {
        const along = madd(EDGE_HIP, sub(end, EDGE_HIP), 0.56);
        const hub = add(along, [22, 3, 0]);
        for (const k of [-1, 1]) {
          const near = kit.screen([0, 0, k]);
          kit.beam(at(along, 27 * k), at(hub, 27 * k), 4, 3, near(kit.frame, 0.3), g);
        }
        kit.rod(at(hub, -28), at(hub, 28), 1.7, kit.steel, g, 20);
        for (const z of [-2.4, 2.4]) {
          const p = kit.plate(12, 4.4, kit.iron, kit.ironEdge);
          p.position.set(hub[0], hub[1], z);
          g.add(p);
        }
      },
    });
    return { update: swing.move };
  },
  travel: (P) => P.legs.R.ankle,
  arcs: [hipArc],
  marks: [(P) => add(P.hip, [2, -24, 0]), (P, _l, _h, s) => madd(P.legs[s].ankle, P.legs[s].ant, -8), atHead],
  faults: {
    arch: { at: (P) => [P.hip], r: 13, arc: 'hip', view: SIDE },
    short: { at: (P) => both((s) => P.legs[s].ankle), r: 9, arc: 'hip', view: SIDE },
  },
  // (the feet, kicked too high)
  frame: [[-88, 156, 0]],
};

export const LIFTS: Record<string, Lift3D> = {
  'glute-ham-raise': gluteHam,
  'hip-abduction-machine': abduction,
  'machine-glute-kickback': kickback,
  'machine-hip-thrust': thrust,
  'reverse-hyperextension': reverse,
};
