import { Group } from 'three';
import { madd } from '../../math';
import type { Lift3D } from '../lift';
import { bar, both, elbow, elbowTag, hands, plates } from './parts';

/** A barbell and a bench. */

/* ---------- flat bench press ---------- */

/** the pad's top: lower than the flat drawing's (45), whose lifter is thinner, so the back rests on it and doesn't sink in */
const TOP = 41;
const benchBar = bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
const bench: Lift3D = {
  open: { yaw: 26, pitch: 17 },
  grip: { bar: [0, 0, 1] },
  build(kit, set) {
    const g = new Group();
    kit.padAt([-22, TOP, 0], 118, 28, 7, g);
    // the frame: a spine under the pad on two feet
    const under = TOP - 11.6;
    kit.beam([-74, under, 0], [30, under, 0], 6, 6, kit.frame, g);
    for (const [x, w] of [
      [-66, 46],
      [24, 40],
    ]) {
      kit.beam([x, 1, 0], [x, under + 0.6, 0], 6, 6, kit.frame, g);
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

export const LIFTS: Record<string, Lift3D> = { 'bench-press': bench };
