import { Group } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { add, DEG, dist, madd, norm, rot, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { holding } from './cables';
import { backrest, padFrom, stackBeside } from './machines';
import { atElbow, atHead, both } from './parts';
import { elbows, grip, headrest, mirrored, settled, stool } from './swings';

/** Machines for long arms that open and close: the pec deck, the same facing its pad, and the lateral raise. */

const SIDE = { yaw: 8, pitch: 5 };
const OVER = { yaw: 66, pitch: 26 };
const ABOVE = { yaw: 70, pitch: 48 };
const UP: V3 = [0, 1, 0];
const travel: Lift3D['travel'] = (P) => P.arms.R.h;
const eachHand = { at: (P) => both((s) => P.arms[s].h), r: 9, view: ABOVE } satisfies Lift3D['faults'][string];
const eachShoulder = { at: (P) => both((s) => P.shoulder[s]), r: 10, view: SIDE } satisfies Lift3D['faults'][string];

/* ---------- arms that hang from above and sweep round ---------- */

/** how high the arms swing, over the head, and how far under them the handles hang from */
const OVERHEAD = 148;
/** the top of the machine, over the lifter */
const TOP: V3[] = [[0, OVERHEAD + 9, 20], [0, OVERHEAD + 9, -20]];
/** each arm's two links: the second one swings free, so the hands can come in and go out a little */
const LONG = 50;
const FREE = 17;
/** half the space two fists side by side take up */
const FIST = 6.6;

/** A pair of them round upright axles over the shoulders, their handles `y` cm up. */
function sweeping(hub: V3, y: number) {
  const { grip: held, palms } = holding(() => UP);
  return {
    grip: held,
    /** the hands stay at the handles' height, and never cross */
    hold(P: Pose): Pose {
      let Q = P;
      for (const s of SIDES) {
        const [S, h] = [P.arms[s].s, P.arms[s].h].map((p) => mirrored(p, s));
        // (as far from the shoulder as they were, so the elbows stay as bent)
        const far = Math.sqrt(dist(h, S) ** 2 - (y - S[1]) ** 2);
        const [ahead, , out] = norm([h[0] - S[0], 0, h[2] - S[2]]);
        const z = Math.max(S[2] + far * out, FIST);
        const x = S[0] + (z > FIST ? far * ahead : Math.sqrt(far ** 2 - (z - S[2]) ** 2));
        Q = nudge(Q, sub([x, y, z], h), [s]);
      }
      return palms(Q);
    },
    arms(kit: Kit, set: Group) {
      const over = kit.screen(UP);
      const [frame, iron] = [over(kit.frame, 0.35), over(kit.iron, 0.35)];
      const all = SIDES.map((s) => {
        const k = s === 'R' ? 1 : -1;
        const [long, free] = [new Group(), new Group()];
        kit.beam([0, 0, 0], [LONG, 0, 0], 4.6, 5, frame, long);
        kit.rod([0, -3.4, 0], [0, 4.4, 0], 4.2, iron, long, 28);
        kit.rod([LONG, -7.6, 0], [LONG, 3.4, 0], 2.8, iron, long, 24);
        kit.beam([0, 0, 0], [FREE, 0, 0], 3.6, 4, frame, free);
        const drop = y - OVERHEAD + 5;
        kit.rod([FREE, 1.6, 0], [FREE, drop + 10, 0], 1.4, kit.steel, free);
        grip(kit, free, [FREE, drop, 0], [0, -1, 0], 11, 9);
        set.add(long, free);
        kit.weld(long);
        kit.weld(free);
        return (P: Pose) => {
          const [hx, hz] = [P.arms[s].h[0] - hub[0], P.arms[s].h[2] - k * hub[2]];
          const far = Math.min(Math.hypot(hx, hz), LONG + FREE - 0.01);
          // (the free link trails behind the arm as it's pulled round)
          const lead = Math.acos((far * far + LONG * LONG - FREE * FREE) / (2 * far * LONG));
          const a = Math.atan2(hz, hx) + k * lead;
          const joint: V3 = [hub[0] + LONG * Math.cos(a), OVERHEAD, k * hub[2] + LONG * Math.sin(a)];
          long.rotation.y = -a;
          long.position.set(hub[0], OVERHEAD, k * hub[2]);
          free.rotation.y = -Math.atan2(P.arms[s].h[2] - joint[2], P.arms[s].h[0] - joint[0]);
          free.position.set(joint[0], OVERHEAD - 5, joint[2]);
        };
      });
      return (P: Pose) => all.forEach((f) => f(P));
    },
  };
}
/** How far round the right hand has gone from where it starts, degrees. */
const swept = (hub: V3, start: Pose) => {
  const round = (P: Pose) => Math.atan2(P.arms.R.h[2] - hub[2], P.arms.R.h[0] - hub[0]) / DEG;
  const from = round(start);
  return (P: Pose) => Math.abs(round(P) - from);
};

const DECK: V3 = [-8, 0, 14];
const deckArms = sweeping(DECK, 97);
const pecDeck: Lift3D = {
  grip: deckArms.grip,
  hold: deckArms.hold,
  open: { yaw: 52, pitch: 20 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 51, -46, 32, [66, 52]);
    const on = backrest(kit, still, settled(start), 4, 56, 28);
    headrest(kit, still, on, 68, 4.6);
    const mast = -40;
    const over = kit.screen(UP)(kit.frame, 0.35);
    kit.beam([mast, 3, 0], [mast, OVERHEAD + 7, 0], 8, 8, kit.frame, still);
    kit.beam([mast, on(40, 12)[1], 0], on(40, 12), 5, 5, kit.frame, still);
    kit.beam([mast, OVERHEAD + 7, 0], [DECK[0], OVERHEAD + 7, 0], 7, 6, over, still);
    kit.beam([DECK[0], OVERHEAD + 7, -17], [DECK[0], OVERHEAD + 7, 17], 7, 5, over, still);
    set.add(still);
    kit.weld(still, false);
    const move = deckArms.arms(kit, set);
    const raise = stackBeside(kit, set, -64, 0, 124, 0);
    const round = swept(DECK, start);
    return {
      update(P) {
        move(P);
        raise(round(P) * 0.3);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { bent: { ...eachHand, arc: 'elbow' }, short: eachHand, round: eachShoulder },
  frame: TOP,
};

const REAR: V3 = [7, 0, 18];
const rearArms = sweeping(REAR, 92);
const reverse: Lift3D = {
  grip: rearArms.grip,
  hold: rearArms.hold,
  open: { yaw: -46, pitch: 20 },
  more: [{ id: 'front', label: 'Front', yaw: 60, pitch: 14 }],
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 51, -30, 92, [56, 60], 14);
    const { hip, thorax: { u, f } } = start;
    const on = (up: number, ahead: number): V3 => madd(madd(hip, u, up), f, ahead);
    padFrom(kit, still, on(16, 14.4), on(48, 17), 26);
    kit.beam(on(21, 25.6), on(43, 27.4), 5, 5, kit.frame, still);
    const mast = 92;
    const over = kit.screen(UP)(kit.frame, 0.35);
    kit.beam([mast, 3, 0], [mast, OVERHEAD + 7, 0], 8, 8, kit.screen([1, 0, 0])(kit.frame, 0.3), still);
    kit.beam([mast, on(32, 27)[1], 0], on(32, 27), 5, 5, kit.frame, still);
    kit.beam([mast, OVERHEAD + 7, 0], [REAR[0], OVERHEAD + 7, 0], 7, 6, over, still);
    kit.beam([REAR[0], OVERHEAD + 7, -21], [REAR[0], OVERHEAD + 7, 21], 7, 5, over, still);
    set.add(still);
    kit.weld(still, false);
    const move = rearArms.arms(kit, set);
    const raise = stackBeside(kit, set, 114, 0, 124, 180);
    const round = swept(REAR, start);
    return {
      update(P) {
        move(P);
        raise(round(P) * 0.3);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { squeeze: { ...eachShoulder, view: { yaw: -60, pitch: 34 } }, short: { ...eachHand, view: { yaw: -60, pitch: 44 } } },
  frame: TOP,
};

/* ---------- lateral raise ---------- */

const PIVOT: V3 = [1, 104, 18];
/** where the pads press, down the upper arm from the shoulder, and how thick the arm is there */
const PRESS = 22;
const SKIN = 5;
const X: V3 = [1, 0, 0];
/** how far the upper arm is out from hanging straight down, degrees */
const lifted = (P: Pose, s: Side = 'R') => {
  const [, y, z] = sub(mirrored(P.arms[s].e, s), PIVOT);
  return Math.atan2(z, -y) / DEG;
};
/** where a hand is, and its thumb, with the arm hanging down */
const HELD: V3 = rot(sub([34, 81, 29], PIVOT), X, 15.4);
const handleOf = (P: Pose, s: Side): V3 => add(PIVOT, rot(HELD, X, -lifted(P, s)));
const turning = holding((P, s) => mirrored(rot(UP, X, -lifted(P, s)), s));
const lateral: Lift3D = {
  grip: turning.grip,
  hold(P) {
    let Q = P;
    for (const s of SIDES) Q = nudge(Q, sub(handleOf(P, s), mirrored(P.arms[s].h, s)), [s]);
    // (the elbows stay where they were: what turns with them is the forearm)
    return turning.palms(Q);
  },
  open: { yaw: 58, pitch: 9 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 55, -46, 18, [66, 52]);
    const on = backrest(kit, still, start, 4, 56, 28);
    const mast = -40;
    const AXLE = -16;
    kit.beam([mast, 3, 0], [mast, PIVOT[1], 0], 8, 8, kit.frame, still);
    kit.beam([mast, on(30, 12)[1], 0], on(30, 12), 5, 5, kit.frame, still);
    kit.beam([mast, PIVOT[1], -PIVOT[2] - 3], [mast, PIVOT[1], PIVOT[2] + 3], 6, 6, kit.frame, still);
    for (const k of [-1, 1]) kit.rod([mast, PIVOT[1], k * PIVOT[2]], [AXLE - 3, PIVOT[1], k * PIVOT[2]], 3.4, kit.steel, still, 24);
    set.add(still);
    kit.weld(still, false);
    /** an arm each side, made hanging down from its axle */
    const all = SIDES.map((s) => {
      const k = s === 'R' ? 1 : -1;
      const g = new Group();
      g.position.set(PIVOT[0], PIVOT[1], k * PIVOT[2]);
      set.add(g);
      const near = kit.screen([0, 0, k])(kit.frame, 0.4);
      const back = AXLE - PIVOT[0];
      const out = (d: number) => k * (SKIN + d);
      kit.rod([back - 3, 0, 0], [back + 3, 0, 0], 4.8, kit.iron, g, 28);
      kit.beam([back, 0, 0], [back, -PRESS, out(9)], 5, 4, near, g);
      const face = new Group();
      face.position.set(1, -PRESS, out(0));
      face.rotation.x = (-k * Math.PI) / 2;
      kit.padAt([0, 0, 0], 15, 13, 5, face);
      g.add(face);
      // on past the pad to a handle
      const h: V3 = [HELD[0], HELD[1], k * HELD[2]];
      const low = add(h, [0, -11, 0]);
      kit.beam([back - 1, -PRESS, out(9)], [10, -PRESS, out(9)], 4.4, 4, near, g);
      kit.beam([9, -PRESS, out(9)], low, 3.6, 3.6, near, g);
      grip(kit, g, h, UP, 11, 9);
      kit.weld(g);
      return (P: Pose) => void (g.rotation.x = -k * lifted(P, s) * DEG);
    });
    const raise = stackBeside(kit, set, -64, 0, 124, 0);
    const from = lifted(start);
    return {
      update(P) {
        for (const f of all) f(P);
        raise((lifted(P) - from) * 0.4);
      },
    };
  },
  travel: (P) => P.arms.R.e,
  arcs: [{ id: 'lift', label: 'Arm lift', at: (P, s) => [madd(P.arms[s].s, UP, -30), P.arms[s].s, P.arms[s].e], r: 17, tag: (P, s) => add(P.arms[s].s, [0, -24, s === 'R' ? 16 : -16]) }],
  marks: [atHead, atElbow, 'low'],
  faults: {
    // (from higher up: straight on, the hands are in front of what's wrong)
    shrug: { ...eachShoulder, view: OVER },
    high: { at: (P) => both((s) => P.arms[s].e), r: 9, arc: 'lift', view: OVER },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'pec-deck-fly': pecDeck,
  'reverse-pec-deck': reverse,
  'machine-lateral-raise': lateral,
};
