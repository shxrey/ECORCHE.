import { Group } from 'three';
import { madd, sstep, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { clear } from './clear';
import { both, elbow, elbowTag, hands, hip, hipTag } from './parts';

/** Cable machines with a seat. */

/* ---------- wide-grip pulldown ---------- */

const PULLEY: V3 = [14, 236, 0];
/** the machine stands in front of the lifter, as a real one does: the tower, its stack, and an arm out over their head */
const TOWER = 84;
const pulldown: Lift3D = {
  open: { yaw: -34, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  // (by the hint, the upper arms roll fast as the pull starts)
  bend: true,
  // the bar comes a little forward as it passes the face, and down in front of the upper chest, not into it
  hold: (P) => clear(nudge(P, [3 * (1 - sstep(128, 152, hands(P)[1])), 0, 0])),
  build(kit, set, start) {
    const g = new Group();
    // the seat, its post and the rollers over the thighs
    kit.padAt([4, 48.2, 0], 40, 36, 7, g);
    kit.beam([4, 1, 0], [4, 41, 0], 7, 7, kit.frame, g);
    kit.beam([-22, 3, 0], [TOWER, 3, 0], 7, 6, kit.frame, g);
    kit.beam([-20, 3, -26], [-20, 3, 26], 7, 6, kit.frame, g);
    const behind = kit.screen([1, 0, 0]);
    const [front, steel, iron] = [kit.frame, kit.steel, kit.iron].map((m) => behind(m, 0.14));
    kit.beam([62, 3, 0], [62, 66, 0], 6, 6, front, g);
    kit.rod([62, 66, 0], [30, 75.4, 0], 2, front, g, 14);
    for (const k of [-1, 1]) {
      const r = kit.rod([30, 75.4, k * 6], [30, 75.4, k * 22], 5, kit.pad, g, 28);
      r.receiveShadow = true;
      kit.rod([30, 75.4, k * 22], [30, 75.4, k * 23], 5.2, kit.rubber, g, 28);
      kit.rod([30, 75.4, k * 5], [30, 75.4, k * 6], 5.2, kit.rubber, g, 28);
    }
    kit.rod([30, 75.4, -23], [30, 75.4, 23], 1.2, kit.steel, g, 14);
    // the tower
    for (const k of [-1, 1]) {
      kit.beam([TOWER, 0, k * 20], [TOWER, 243, k * 20], 7, 6, front, g);
      kit.rod([TOWER, 8, k * 9], [TOWER, 240, k * 9], 1, steel, g, 12);
    }
    kit.beam([TOWER, 243, -23], [TOWER, 243, 23], 7, 6, front, g);
    kit.beam([TOWER, 3, -36], [TOWER, 3, 36], 8, 6, front, g);
    // the arm over the lifter, and the wheels the cable runs on
    kit.beam([TOWER + 3, 248, 0], [PULLEY[0] - 8, 248, 0], 6, 6, kit.frame, g);
    const wheel = 5;
    kit.pulley([PULLEY[0] + wheel, PULLEY[1] + 3, 0], wheel, g);
    kit.pulley([TOWER - wheel, PULLEY[1] + 3, 0], wheel, g, steel, front);
    // the stack: the plates above the pin ride with the bar
    const STACK = 12;
    const PIN = 5;
    const plate = (i: number): V3 => [TOWER, 10 + i * 4.3, 0];
    const lifted = new Group();
    lifted.userData.moves = true;
    for (let i = 0; i < STACK; i++) kit.box(plate(i), [13, 3.9, 30], 0.5, iron, i >= STACK - PIN ? lifted : g);
    kit.rod([TOWER, 10, 0], [TOWER, 10 + STACK * 4.3 + 3, 0], 1.1, steel, lifted, 12);
    g.add(lifted);
    // the bar: straight in the middle, its ends angled down, rubber where the hands go
    const b = new Group();
    b.userData.moves = true;
    kit.rod([0, 0, -48], [0, 0, 48], 1.45, kit.steel, b);
    for (const k of [-1, 1]) {
      kit.ball([0, 0, k * 48], 1.45, kit.steel, b);
      kit.rod([0, 0, k * 48], [0, -6.5, k * 63], 1.45, kit.steel, b);
      kit.ball([0, -6.5, k * 63], 1.75, kit.rubber, b);
      kit.rod([0, 0, k * 35], [0, 0, k * 47.6], 1.62, kit.rubber, b);
    }
    kit.rod([0, 0, 0], [0, 5.4, 0], 1, kit.steel, b, 12);
    kit.box([0, 0.4, 0], [4, 3.6, 5.6], 0.8, kit.steel, b);
    g.add(b);
    const down = kit.cableLine(g);
    const over = kit.cableLine(g);
    const up = kit.cableLine(g);
    set.add(g);
    kit.weld(g, false);
    const length = (h: V3) => Math.hypot(h[0] - PULLEY[0], h[1] - PULLEY[1]);
    const rest = length(hands(start));
    return {
      update: (P) => {
        const h = hands(P);
        b.position.set(...h);
        const lift = Math.max(0, length(h) - rest);
        lifted.position.y = lift;
        down([h[0], h[1] + 5.2, 0], [PULLEY[0], PULLEY[1] + 3, 0]);
        over([PULLEY[0] + wheel, PULLEY[1] + 3 + wheel, 0], [TOWER - wheel, PULLEY[1] + 3 + wheel, 0]);
        up([TOWER, PULLEY[1] + 3, 0], [TOWER, 10 + STACK * 4.3 + 3 + lift, 0]);
      },
    };
  },
  ghost(kit, set, glass) {
    const b = new Group();
    kit.rod([0, 0, -48], [0, 0, 48], 1.45, glass, b);
    for (const k of [-1, 1]) kit.rod([0, 0, k * 48], [0, -6.5, k * 63], 1.45, glass, b);
    kit.weld(b);
    set.add(b);
    return { group: b, update: (P) => void b.position.set(...hands(P)) };
  },
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.22],
  arcs: [
    { id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag, away: true },
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
  ],
  marks: [
    (P) => madd(P.head, P.headF.u, 12),
    (P, _l, _h, s) => P.arms[s].e,
    'low',
  ],
  solid: [
    // the stack, then the posts and rods above it
    ...[14, 26, 38, 50, 62].flatMap((y) => [-10, 10].map((z): [V3, number, number] => [[TOWER, y, z], 12, 1.4])),
    ...[80, 100, 120, 140, 160, 180, 200, 220].flatMap((y) => [-18, 0, 18].map((z): [V3, number, number] => [[TOWER, y, z], 11, 0.8])),
  ],
  faults: {
    lean: { at: (P) => [P.waist], r: 12, arc: 'hip', view: { yaw: -14, pitch: 6 } },
    half: { at: (P) => both((s) => P.arms[s].h), r: 7, arc: 'elbow' },
    shrug: { at: (P) => both((s) => P.shoulder[s]), r: 8, view: { yaw: -72, pitch: 7 } },
  },
  // the lifter and the bar fill the picture; the tower runs on out of the top
  frame: [
    [-30, 2, 0],
    [66, 2, 0],
    [10, 204, 0],
    [4, 190, 62],
    [4, 190, -62],
  ],
};

export const LIFTS: Record<string, Lift3D> = { 'wide-pulldown': pulldown };
