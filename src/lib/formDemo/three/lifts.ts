import { Group, type Material } from 'three';
import type { Pose, Side } from '../body';
import { add, angleAt, madd, mix3, mul, norm, sub, type V3 } from '../math';
import type { Kit } from './gear';
import type { Grip } from './skeleton';

/**
 * What each lift adds to the 3D stage: its equipment, and which landmarks the
 * coaching overlay pins to. The movement, tempo, steps, mistakes and their
 * words all come from the demo itself (src/content/formDemos/).
 */

export interface Equipment {
  /** moves it to where the pose has it */
  update: (P: Pose) => void;
}

export interface ArcSpec {
  id: string;
  label: string;
  /** the joint and the two points its angle opens toward, on a side */
  at: (P: Pose, s: Side) => [V3, V3, V3];
  /** cm from the joint */
  r: number;
  /** where its label goes: a point off the body, on the open side of the joint */
  tag: (P: Pose, s: Side) => V3;
  /** measured on the arm farther from the machine, where both show */
  away?: boolean;
}

export interface FaultSpec {
  /** the joints that drift, ringed */
  at: (P: Pose, near: Side) => V3[];
  /** the ring's radius, cm */
  r?: number;
  /** the joint angle that shows it, if one does; the others step aside */
  arc?: string;
  /** the angle that shows it best, when the opening one doesn't */
  view?: { yaw: number; pitch: number };
  /** rings show the whole time (a fault of tempo, not of position) */
  always?: boolean;
}

export interface PresetSpec {
  id: string;
  label: string;
  yaw: number;
  pitch: number;
}

export interface Lift3D {
  /** opening angle: a three-quarter view that shows the shape and the side at once (degrees; 0 is the lifter's right, 90 their front) */
  open: { yaw: number; pitch: number };
  /** angles besides the demo's own views */
  more?: PresetSpec[];
  grip: Grip;
  /** `start` is the lifter in the stretch, where a cable is at its shortest or longest */
  build: (kit: Kit, set: Group, start: Pose) => Equipment;
  /** the bar's ghost, for a mistake that moves it */
  ghost?: (kit: Kit, set: Group, glass: Material) => Equipment & { group: Group };
  /** what travels: the bar's path is drawn through it */
  travel: (P: Pose, s: Side) => V3;
  arcs: ArcSpec[];
  /** where each step's badge sits: at a moment's pose, or capping the end of the bar's path the lift starts from ('low', the stretch) or finishes at ('high') */
  marks: (((now: Pose, low: Pose, high: Pose, s: Side) => V3) | 'low' | 'high')[];
  faults: Record<string, FaultSpec>;
  /** the machine's bulk, for labels to keep off: where, how big (cm), and how much it matters */
  solid?: [V3, number, number][];
  /** a guide line that belongs to the lift (over the middle of the foot) */
  plumb?: { x: number; top: number };
  /** what else has to fit in the picture besides the lifter */
  frame?: V3[];
  /** and what's nice to have in it, on a screen wide enough (a bar's plates) */
  wide?: V3[];
}

const hands = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
const elbow = (P: Pose, s: Side): [V3, V3, V3] => [P.arms[s].s, P.arms[s].e, P.arms[s].h];
const knee = (P: Pose, s: Side): [V3, V3, V3] => [P.legs[s].hip, P.legs[s].knee, P.legs[s].ankle];
/** the hip's own angle: between the trunk and the thigh */
const hip = (P: Pose, s: Side): [V3, V3, V3] => {
  const h = P.legs[s].hip;
  return [[P.neck[0], P.neck[1], h[2]], h, P.legs[s].knee];
};
const out = (s: Side, z: number) => (s === 'R' ? z : -z);
const elbowTag = (P: Pose, s: Side): V3 => add(P.arms[s].e, mul(norm(sub(P.arms[s].e, mix3(P.arms[s].s, P.arms[s].h, 0.5))), 9));
const kneeTag = (P: Pose, s: Side): V3 => add(madd(P.legs[s].knee, P.legs[s].ant, 11), [0, 0, out(s, 3)]);
const hipTag = (P: Pose, s: Side): V3 => add(madd(P.legs[s].hip, P.pelvis.f, -19), [0, 0, out(s, 4)]);
const both = (f: (s: Side) => V3): V3[] => [f('R'), f('L')];
const lowBack = (P: Pose): V3 => madd(madd(P.base, P.lumbar.u, 8), P.lumbar.f, -4);

type Plates = { half: number; sleeve: number; plates: [number, number, number][] };

/** A barbell that goes where the hands are. */
const bar = (o: Plates) => ({
  build: (kit: Kit, set: Group): Equipment => {
    const b = kit.barbell(o);
    set.add(b);
    return { update: (P) => void b.position.set(...hands(P)) };
  },
  ghost: (kit: Kit, set: Group, glass: Material) => {
    const b = kit.barbell({ ...o, ghost: glass });
    set.add(b);
    return { group: b, update: (P: Pose) => void b.position.set(...hands(P)) };
  },
});

/** a loaded bar's ends, at the heights it travels between */
const plates = (x: number, ...ys: number[]): V3[] =>
  ys.flatMap((y) =>
    [-82, 82].flatMap((z): V3[] => [
      [x, y + 23, z],
      [x, y - 23, z],
      [x - 23, y, z],
      [x + 23, y, z],
    ]),
  );

/* ---------- flat bench press ---------- */

const benchBar = bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
const bench: Lift3D = {
  open: { yaw: 26, pitch: 17 },
  grip: { bar: [0, 0, 1] },
  build(kit, set) {
    const g = new Group();
    kit.padAt([-22, 45, 0], 118, 28, 7, g);
    // the frame: a spine under the pad on two feet
    kit.beam([-74, 33.4, 0], [30, 33.4, 0], 6, 6, kit.frame, g);
    for (const [x, w] of [
      [-66, 46],
      [24, 40],
    ]) {
      kit.beam([x, 1, 0], [x, 34, 0], 6, 6, kit.frame, g);
      kit.beam([x, 3, -w / 2], [x, 3, w / 2], 6, 5, kit.frame, g);
      for (const k of [-1, 1]) kit.box([x, 2.8, (k * w) / 2], [6.6, 5.6, 2.4], 0.8, kit.rubber, g);
    }
    kit.beam([-66, 13, 0], [24, 13, 0], 4, 4, kit.frame, g);
    set.add(g);
    kit.weld(g, false);
    return benchBar.build(kit, set);
  },
  ghost: benchBar.ghost,
  // up the middle of the bar, in the clear between the arms
  travel: (P) => hands(P),
  arcs: [{ id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag }],
  marks: [
    (P) => madd(P.head, P.headF.u, 11),
    (P, _l, _h, s) => madd(P.arms[s].e, [0, -1, 0], 6),
    'low',
    'high',
  ],
  faults: {
    flare: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: { yaw: 64, pitch: 50 } },
    bounce: { at: (P) => [hands(P)], r: 8, always: true },
    butt: { at: (P) => [madd(P.hip, P.pelvis.f, -8)], r: 11 },
    wrists: { at: (P) => both((s) => P.arms[s].w), r: 6.5, view: { yaw: 10, pitch: 7 } },
  },
  frame: [
    [-82, 30, 0],
    [-66, 2, 23],
    [-66, 2, -23],
  ],
  wide: plates(-38, 74, 100),
};

/* ---------- back squat ---------- */

const squatBar = bar({
  half: 96,
  sleeve: 70,
  plates: [
    [75, 22.5, 4.6],
    [80, 22.5, 4.6],
  ],
});
const squat: Lift3D = {
  open: { yaw: 27, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  build: squatBar.build,
  ghost: squatBar.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.28],
  arcs: [
    { id: 'knee', label: 'Knee', at: knee, r: 13, tag: kneeTag },
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
  ],
  marks: [
    (P, _l, _h, s) => mix3(P.arms[s].h, hands(P), 0.42),
    (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -11),
    (_p, low, _h, s) => madd(mix3(low.legs[s].hip, low.legs[s].knee, 0.55), low.legs[s].ant, -8),
    (P, _l, _h, s) => madd(P.legs[s].knee, P.legs[s].ant, 6),
  ],
  faults: {
    cave: { at: (P) => both((s) => P.legs[s].knee), r: 9, view: { yaw: 76, pitch: 6 } },
    heels: { at: (P) => both((s) => P.legs[s].heel), r: 7 },
    round: { at: (P) => [lowBack(P)], r: 10, view: { yaw: -8, pitch: 6 } },
    goodmorning: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'hip' },
    half: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'knee', view: { yaw: 8, pitch: 5 } },
  },
  plumb: { x: 3.5, top: 168 },
  wide: plates(0, 95, 146),
};

/* ---------- wide-grip pulldown ---------- */

const PULLEY: V3 = [14, 236, 0];
/** the machine stands in front of the lifter, as a real one does: the tower, its stack, and an arm out over their head */
const TOWER = 84;
const pulldown: Lift3D = {
  open: { yaw: -34, pitch: 9 },
  grip: { bar: [0, 0, 1] },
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

/* ---------- Romanian deadlift ---------- */

const rdlBar = bar({ half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] });
const rdl: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 5 }],
  grip: { bar: [0, 0, 1] },
  build: rdlBar.build,
  ghost: rdlBar.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.45],
  arcs: [
    { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag },
    { id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag },
  ],
  marks: [
    (P) => madd(P.head, P.headF.u, 9),
    (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -12),
    (_p, low, _h, s) => madd(mix3(low.legs[s].hip, low.legs[s].knee, 0.6), low.legs[s].ant, -8),
    (P, _l, _h, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2]],
  ],
  faults: {
    round: { at: (P) => [madd(madd(P.waist, P.lumbar.f, -3), P.lumbar.u, -4)], r: 12 },
    squat: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee' },
    drift: { at: (P) => both((s) => P.arms[s].h), r: 8, view: { yaw: 8, pitch: 5 } },
    lean: { at: (P) => [P.waist], r: 11, arc: 'hip', view: { yaw: 8, pitch: 5 } },
  },
  plumb: { x: 5, top: 120 },
  wide: plates(10, 50, 88),
};

export const LIFTS: Record<string, Lift3D> = {
  'bench-press': bench,
  'back-squat': squat,
  'wide-pulldown': pulldown,
  'barbell-rdl': rdl,
};

export const arcAngle = (a: ArcSpec, P: Pose, s: Side) => angleAt(...a.at(P, s));
