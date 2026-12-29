import { Group } from 'three';
import type { Arm, Pose, Side } from '../../body';
import { dist, madd, mul, norm, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { carried, nudge } from '../settle';
import { flatBench } from './benches';
import { atBack, atElbow, atHead, bar, beside, both, elbow, elbowTag, hipTag, lowBack, plates } from './parts';

/** Barbell lifts braced on a bench: a row lying on it, a thrust with the back against it, and the forearms alone. */

const SIDE = { yaw: 8, pitch: 6 };

/* ---------- seal row ---------- */

/** the pad's top, under the chest */
const HIGH = 82.5;
const sealBar = bar({ half: 100, sleeve: 72, plates: [[77, 18, 4.6]] });
const seal: Lift3D = {
  open: { yaw: 24, pitch: 8 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 5 }],
  grip: { bar: [0, 0, 1] },
  build(kit, set) {
    const g = new Group();
    kit.padAt([-36, HIGH, 0], 140, 26, 6, g);
    // the frame stops short of the bar, which comes right up to the underside of the pad
    const under = HIGH - 10.4;
    kit.beam([-104, under, 0], [-10, under, 0], 6, 6, kit.frame, g);
    for (const [x, w] of [
      [-90, 56],
      [32, 50],
    ]) {
      kit.beam([x, 1, 0], [x, under + 2.6, 0], 6, 6, kit.frame, g);
      kit.beam([x, 3, -w / 2], [x, 3, w / 2], 6, 5, kit.frame, g);
      for (const k of [-1, 1]) kit.box([x, 2.8, (k * w) / 2], [6.6, 5.6, 2.4], 0.8, kit.rubber, g);
    }
    kit.beam([-90, 4, 0], [32, 4, 0], 5, 5, kit.frame, g);
    kit.beam([-40, 4, 0], [-14, under, 0], 5, 5, kit.frame, g);
    set.add(g);
    kit.weld(g, false);
    return sealBar.build(kit, set);
  },
  ghost: sealBar.ghost,
  travel: beside(40),
  arcs: [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }],
  marks: [atBack, 'high', 'low'],
  faults: {
    short: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE },
    heave: { at: (P) => [P.neck], r: 12, view: SIDE },
  },
  frame: [
    [-92, 2, 24],
    [-92, 2, -24],
    [40, 132, 0],
  ],
  wide: plates(14, 34, 71),
};

/* ---------- hip thrust ---------- */

/** a bench across the lifter, its near edge under the shoulder blades */
const EDGE: V3 = [-44, 45.5, 0];
const thrustBar = bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] }, { fit: (kit, g) => void kit.rod([0, 0, -21], [0, 0, 21], 4.2, kit.pad, g, 28) });
const thrust: Lift3D = {
  open: { yaw: 27, pitch: 10 },
  grip: { bar: [0, 0, 1] },
  // at the bottom the thighs come up to meet the bar: it rolls that much toward the belly
  hold: (P) => nudge(P, mul(P.pelvis.u, 2.4 * (1 - sstep(25, 48, P.hip[1])))),
  build(kit, set) {
    const g = new Group();
    const mid = EDGE[0] - 15;
    kit.padAt([mid, EDGE[1], 0], 30, 108, 7, g);
    kit.beam([mid, EDGE[1] - 11.6, -46], [mid, EDGE[1] - 11.6, 46], 6, 6, kit.frame, g);
    for (const k of [-1, 1]) {
      kit.beam([mid, 1, k * 38], [mid, EDGE[1] - 11, k * 38], 6, 6, kit.frame, g);
      kit.beam([mid - 19, 3, k * 38], [mid + 17, 3, k * 38], 6, 5, kit.frame, g);
      for (const e of [-19, 17]) kit.box([mid + e, 2.8, k * 38], [2.4, 5.6, 6.6], 0.8, kit.rubber, g);
    }
    kit.beam([mid, 13, -38], [mid, 13, 38], 4, 4, kit.frame, g);
    set.add(g);
    kit.weld(g, false);
    return thrustBar.build(kit, set);
  },
  ghost: thrustBar.ghost,
  travel: beside(44),
  // (measured as the readout under the picture measures it, so the two agree)
  arcs: [{ id: 'hip', label: 'Hip', at: (P, s) => [P.neck, P.hip, P.legs[s].knee], r: 13, tag: hipTag }],
  marks: [atHead, 'high', 'low'],
  faults: {
    arch: { at: (P) => [lowBack(P)], r: 11, view: SIDE },
    half: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'hip', view: SIDE },
  },
  frame: [[-80, 30, 0], [-74, 46, 40]],
  wide: [...plates(4, 38, 71), [4, 50, 104], [4, 50, -104]],
};

/* ---------- wrist curls ---------- */

/** Slides the forearms along the thighs, the wrists bent as they were: the knees are thicker in 3D, and the bar has to clear them. */
function pastKnees(P: Pose, by: V3): Pose {
  const Q = nudge(P, by);
  const arm = (s: Side): Arm => {
    const [A, B] = [P.arms[s], Q.arms[s]];
    const [a, b] = [norm(sub(A.w, A.e)), norm(sub(B.w, B.e))];
    const [x, y] = carried(sub(A.h, A.w), a, b);
    return { ...B, h: madd(B.w, norm([x, y, 0]), dist(A.h, A.w)), palm: carried(A.palm, a, b) };
  };
  return { ...Q, arms: { R: arm('R'), L: arm('L') } };
}

/** a short bar with its weights fixed on */
const small = bar({ half: 63, sleeve: 43, plates: [[49, 10, 4]] });
const wrists: Lift3D = {
  open: { yaw: 58, pitch: 30 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 12 }],
  grip: { bar: [0, 0, 1] },
  hold: (P) => pastKnees(P, [3.2, 0.9, 0]),
  build(kit, set) {
    const g = new Group();
    flatBench(kit, g, 45.4, { from: -40, to: 24, wide: 30 });
    set.add(g);
    kit.weld(g, false);
    return small.build(kit, set);
  },
  ghost: small.ghost,
  travel: beside(21),
  // (the wrist passes through straight, so its angle would read the same up as down: the readout under the picture says which)
  arcs: [],
  marks: [atElbow, 'low', 'high'],
  faults: {
    lift: { at: (P) => both((s) => P.arms[s].w), r: 7, view: { yaw: 58, pitch: 14 } },
    short: { at: (P) => both((s) => P.arms[s].h), r: 6 },
    bounce: { at: (P) => both((s) => P.arms[s].h), r: 6, always: true },
  },
  // close up: the forearms, the hands and what they rest on
  fit: [18, 66].flatMap((x) => [44, 82].flatMap((y) => [-25, 25].map((z): V3 => [x, y, z]))),
  wide: [-1, 1].map((k): V3 => [54, 60, k * 54]),
};

export const LIFTS: Record<string, Lift3D> = {
  'seal-row': seal,
  'barbell-hip-thrust': thrust,
  'wrist-curl': wrists,
  'reverse-wrist-curl': wrists,
};
