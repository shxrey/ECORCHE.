import { Group, type Material } from 'three';
import type { Pose } from '../../body';
import { madd, norm, sstep, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { seat } from './benches';
import { bulk, closeHandle, holding, neutral, onCable, singleHandle, tower } from './cables';
import { clear } from './clear';
import { atElbow, atHip, beside, both, elbow, elbowTag, hands, hip, hipTag } from './parts';

/** Cable machines with a seat. */

/* ---------- wide-grip pulldown ---------- */

const PULLEY: V3 = [14, 236, 0];
/** the machine stands in front of the lifter, as a real one does: the tower, its stack, and an arm out over their head */
const TOWER = 84;
/** What hangs from the station's cable: made round its hands' middle, `reach` cm below where the cable clips on. */
interface Hangs {
  make: (kit: Kit, glass?: Material) => Group;
  reach: number;
  /** hangs along the cable, not just straight down from it */
  swings?: boolean;
}
/** where the cable comes down from: the front of the wheel */
const DROP: V3 = [PULLEY[0], PULLEY[1] + 3, 0];
const hang =
  ({ swings }: Hangs, b: Group) =>
  (P: Pose) =>
    swings ? lay(b, hands(P), [0, 0, 1], sub(DROP, hands(P))) : void b.position.set(...hands(P));

/** The pulldown station: a seat under an arm that reaches out over it from the tower, with rollers to hold the thighs down. */
const station = (handle: Hangs): Pick<Lift3D, 'build' | 'ghost' | 'solid' | 'frame'> => ({
  build(kit, set, start) {
    const g = new Group();
    // the seat, its post and the rollers over the thighs
    kit.padAt([4, 48.2, 0], 40, 36, 7, g);
    kit.beam([4, 1, 0], [4, 41, 0], 7, 7, kit.frame, g);
    kit.beam([-22, 3, 0], [TOWER, 3, 0], 7, 6, kit.frame, g);
    kit.beam([-20, 3, -26], [-20, 3, 26], 7, 6, kit.frame, g);
    const { frame, steel, raise } = tower(kit, g, { x: TOWER, top: 243 });
    kit.beam([62, 3, 0], [62, 66, 0], 6, 6, frame, g);
    kit.rod([62, 66, 0], [30, 75.4, 0], 2, frame, g, 14);
    for (const k of [-1, 1]) {
      const r = kit.rod([30, 75.4, k * 6], [30, 75.4, k * 22], 5, kit.pad, g, 28);
      r.receiveShadow = true;
      kit.rod([30, 75.4, k * 22], [30, 75.4, k * 23], 5.2, kit.rubber, g, 28);
      kit.rod([30, 75.4, k * 5], [30, 75.4, k * 6], 5.2, kit.rubber, g, 28);
    }
    kit.rod([30, 75.4, -23], [30, 75.4, 23], 1.2, kit.steel, g, 14);
    // the arm over the lifter, and the wheels the cable runs on
    kit.beam([TOWER + 3, 248, 0], [PULLEY[0] - 8, 248, 0], 6, 6, kit.frame, g);
    const wheel = 5;
    kit.pulley([PULLEY[0] + wheel, PULLEY[1] + 3, 0], wheel, g);
    kit.pulley([TOWER - wheel, PULLEY[1] + 3, 0], wheel, g, steel, frame);
    const b = handle.make(kit);
    b.userData.moves = true;
    g.add(b);
    const down = kit.cableLine(g);
    const over = kit.cableLine(g);
    const up = kit.cableLine(g);
    set.add(g);
    kit.weld(g, false);
    const place = hang(handle, b);
    const length = (h: V3) => Math.hypot(h[0] - PULLEY[0], h[1] - PULLEY[1]);
    const rest = length(hands(start));
    return {
      update: (P) => {
        const h = hands(P);
        place(P);
        down(handle.swings ? madd(h, norm(sub(DROP, h)), handle.reach) : [h[0], h[1] + handle.reach, 0], DROP);
        over([PULLEY[0] + wheel, PULLEY[1] + 3 + wheel, 0], [TOWER - wheel, PULLEY[1] + 3 + wheel, 0]);
        up([TOWER, PULLEY[1] + 3, 0], raise(Math.max(0, length(h) - rest)));
      },
    };
  },
  ghost(kit, set, glass) {
    const b = handle.make(kit, glass);
    kit.weld(b);
    set.add(b);
    return { group: b, update: hang(handle, b) };
  },
  solid: bulk(TOWER, 220),
  // the lifter and the bar fill the picture; the tower runs on out of the top
  frame: [
    [-30, 2, 0],
    [66, 2, 0],
    [10, 204, 0],
    [4, 190, 62],
    [4, 190, -62],
  ],
});

/** The long bar: straight in the middle, its ends angled down, rubber where the hands go. */
const longBar: Hangs = {
  reach: 5.2,
  make(kit, glass) {
    const b = new Group();
    const steel = glass ?? kit.steel;
    kit.rod([0, 0, -48], [0, 0, 48], 1.45, steel, b);
    for (const k of [-1, 1]) {
      kit.rod([0, 0, k * 48], [0, -6.5, k * 63], 1.45, steel, b);
      if (glass) continue;
      kit.ball([0, 0, k * 48], 1.45, steel, b);
      kit.ball([0, -6.5, k * 63], 1.75, kit.rubber, b);
      kit.rod([0, 0, k * 35], [0, 0, k * 47.6], 1.62, kit.rubber, b);
    }
    if (glass) return b;
    kit.rod([0, 0, 0], [0, 5.4, 0], 1, steel, b, 12);
    kit.box([0, 0.4, 0], [4, 3.6, 5.6], 0.8, steel, b);
    return b;
  },
};
const pulldown: Lift3D = {
  ...station(longBar),
  open: { yaw: -34, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  // (by the hint, the upper arms roll fast as the pull starts)
  bend: true,
  // the bar comes a little forward as it passes the face, and down in front of the upper chest, not into it
  hold: (P) => clear(nudge(P, [3 * (1 - sstep(128, 152, hands(P)[1])), 0, 0])),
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
  faults: {
    lean: { at: (P) => [P.waist], r: 12, arc: 'hip', view: { yaw: -14, pitch: 6 } },
    half: { at: (P) => both((s) => P.arms[s].h), r: 7, arc: 'elbow' },
    shrug: { at: (P) => both((s) => P.shoulder[s]), r: 8, view: { yaw: -72, pitch: 7 } },
  },
};

/* ---------- close-grip pulldown: the same station, a close handle ---------- */

const CLOSE = { ...closeHandle(7), swings: true };
const overhead = holding((P) => {
  const [x, y] = norm(sub(DROP, hands(P)));
  return [-y, x, 0];
});
const close: Lift3D = {
  ...pulldown,
  ...station(CLOSE),
  grip: overhead.grip,
  hold: overhead.palms,
  travel: beside(24),
  // (the first by the thighs under the rollers: overhead, both elbows and the handle are already by the head)
  marks: [atHip, atElbow, 'low'],
};

/* ---------- one arm at a time: a seat beside a column, and a single handle ---------- */

const BESIDE = { x: 82, z: 37, y: 206, reach: 24 };
const right = (P: Pose): V3 => P.arms.R.h;
const one = holding(neutral(BESIDE, right), ['R']);
const single: Lift3D = {
  ...onCable({
    column: BESIDE,
    handle: singleHandle,
    at: right,
    along: (P) => one.grip.bar(P, 'R'),
    on: (kit, g) => seat(kit, g, [3, 45, 0], 36, -24),
  }),
  open: { yaw: -30, pitch: 8 },
  one: 'R',
  bend: true,
  grip: { ...one.grip, open: { L: 'loose' } },
  hold: one.palms,
  travel: (P) => [right(P)[0], right(P)[1], right(P)[2] + 12],
  arcs: [{ id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag }],
  marks: [atHip, atElbow, 'low'],
  faults: {
    fault: { at: (P) => [P.shoulder.R], r: 10, view: { yaw: -8, pitch: 5 } },
    short: { at: (P) => [right(P)], r: 8, arc: 'elbow', view: { yaw: -8, pitch: 5 } },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'wide-pulldown': pulldown,
  'close-grip-pulldown': close,
  'single-arm-pulldown': single,
};
