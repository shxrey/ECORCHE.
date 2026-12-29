import { Group } from 'three';
import { madd, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { backPad, flatBench, seat, uprights } from './benches';
import { atBack, atHead, atKnee, bar, beside, both, elbow, elbowTag, hands, plates } from './parts';

/** Presses with a barbell and a bench: flat, up a slope, down one, and sitting. */

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag };
const SIDE = { yaw: 8, pitch: 6 };

const wideBar = bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
/** the bench under a bar: `make` puts up the bench */
const on =
  (make: (kit: Kit, g: Group) => void, held = wideBar): Lift3D['build'] =>
  (kit, set) => {
    const g = new Group();
    make(kit, g);
    set.add(g);
    kit.weld(g, false);
    return held.build(kit, set);
  };

/* ---------- mistakes several of them share ---------- */

const flare = { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: { yaw: 64, pitch: 50 } } satisfies Lift3D['faults'][string];
const bounce = { at: (P) => [hands(P)], r: 8, always: true } satisfies Lift3D['faults'][string];
const half = { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow' } satisfies Lift3D['faults'][string];

/* ---------- flat bench press ---------- */

const bench: Lift3D = {
  open: { yaw: 26, pitch: 17 },
  grip: { bar: [0, 0, 1] },
  build: on((kit, g) => flatBench(kit, g, 41)),
  ghost: wideBar.ghost,
  // up the middle of the bar, in the clear between the arms
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [
    (P) => madd(P.head, P.headF.u, 11),
    (P, _l, _h, s) => madd(P.arms[s].e, [0, -1, 0], 6),
    'low',
    'high',
  ],
  faults: {
    flare,
    bounce,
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
const closeGrip: Lift3D = {
  ...bench,
  marks: [(P, _l, _h, s) => P.arms[s].w, 'low', 'high'],
  faults: { flare, bounce },
  wide: plates(-46, 71, 106),
};

/* ---------- JM press: a short bar, down toward the chin ---------- */

const shortBar = bar({ half: 70, sleeve: 48, plates: [[54, 10, 4]] });
const jm: Lift3D = {
  ...bench,
  open: { yaw: 22, pitch: 12 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  build: on((kit, g) => flatBench(kit, g, 42.5), shortBar),
  ghost: shortBar.ghost,
  marks: [atHead, 'high', 'low'],
  faults: {
    chest: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE },
    short: { ...half, view: SIDE },
  },
  wide: [-1, 1].flatMap((k): V3[] => [
    [-37, 122, k * 70],
    [-44, 62, k * 70],
  ]),
};

/* ---------- decline: head down, the legs hooked over rollers ---------- */

/** the rollers: in the crook of the knees, and over the shins */
const CROOK: V3 = [35, 65.8, 0];
const OVER: V3 = [62.7, 46.7, 0];
const decline: Lift3D = {
  open: { yaw: 26, pitch: 14 },
  grip: { bar: [0, 0, 1] },
  build: on((kit, g) => {
    const at = backPad(kit, g, [0, 66, 0], 20, -84, 20, 12);
    for (const [u, w] of [
      [-60, 46],
      [10, 40],
    ]) {
      const p = at(u, -22);
      kit.beam([p[0], 1, 0], p, 6, 6, kit.frame, g);
      kit.beam([p[0], 3, -w / 2], [p[0], 3, w / 2], 6, 5, kit.frame, g);
    }
    kit.beam([-66, 3, 0], [at(10, -22)[0], 3, 0], 6, 6, kit.frame, g);
    // the rollers stand on an arm between the legs
    kit.beam(at(8, -22), CROOK, 4, 4, kit.frame, g);
    kit.beam(CROOK, OVER, 4, 4, kit.frame, g);
    for (const p of [CROOK, OVER]) {
      kit.rod(madd(p, [0, 0, 1], -22), madd(p, [0, 0, 1], 22), 1.2, kit.steel, g, 14);
      for (const k of [-1, 1]) kit.rod(madd(p, [0, 0, 1], k * 4), madd(p, [0, 0, 1], k * 21), 4.5, kit.pad, g, 28);
    }
    uprights(kit, g, -70, 96);
  }),
  ghost: wideBar.ghost,
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [atKnee, 'low', 'high'],
  faults: { high: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE }, bounce },
  frame: [
    [-84, 26, 0],
    [-70, 2, 20],
    [-70, 2, -20],
  ],
  wide: [...plates(-42, 70, 102), [-70, 108, 57], [-70, 108, -57]],
};

/* ---------- incline ---------- */

const incline: Lift3D = {
  open: { yaw: 30, pitch: 11 },
  grip: { bar: [0, 0, 1] },
  build: on((kit, g) => {
    const at = backPad(kit, g, [0, 50, 0], -30, -84, -6, 11.4);
    seat(kit, g, [8, 39, 0], 33, -62, at(-58, -21.4));
    uprights(kit, g, -72, 116);
  }),
  ghost: wideBar.ghost,
  travel: (P) => hands(P),
  arcs: [elbows],
  marks: [atBack, 'low', 'high'],
  faults: { flare, half: { ...half, view: SIDE }, bounce },
  frame: [
    [-78, 86, 0],
    [-66, 2, 20],
    [-66, 2, -20],
  ],
  wide: [...plates(-38, 88, 126), [-72, 128, 57], [-72, 128, -57]],
};

/* ---------- sitting up, overhead ---------- */

const seated: Lift3D = {
  open: { yaw: 40, pitch: 8 },
  grip: { bar: [0, 0, 1] },
  build: on((kit, g) => {
    const at = backPad(kit, g, [0, 55, 0], -82, -58, -7, 10.8);
    seat(kit, g, [10, 44, 0], 40, -40, at(-34, -20.8));
    uprights(kit, g, -36, 146);
  }),
  ghost: wideBar.ghost,
  travel: beside(40),
  arcs: [elbows],
  marks: [atBack, 'high', 'low'],
  faults: {
    arch: { at: (P) => [P.waist], r: 12, view: SIDE },
    half,
  },
  frame: [
    [4, 170, 30],
    [4, 170, -30],
  ],
  wide: [...plates(4, 112, 164), [-36, 160, 57], [-36, 160, -57]],
};

export const LIFTS: Record<string, Lift3D> = {
  'bench-press': bench,
  'close-grip-bench-press': closeGrip,
  'jm-press': jm,
  'decline-barbell-press': decline,
  'incline-barbell-press': incline,
  'seated-barbell-press': seated,
};
