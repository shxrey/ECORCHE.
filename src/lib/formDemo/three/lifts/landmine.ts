import { Group, type Material, type Object3D } from 'three';
import type { Pose } from '../../body';
import { add, dist, norm, sub, type V3 } from '../../math';
import { lay, type Kit, type Stuff } from '../gear';
import type { Equipment, Lift3D } from '../lift';
import { nudge } from '../settle';
import { offTrunk } from './clear';
import { atBack, atHead, atHip, beside, elbow, elbowTag, hands, hip, hipTag } from './parts';

/** A barbell with one end in a pivot on the floor. The other end, with its plates, swings on a circle round it. */

interface Mine {
  /** where the pivot is, and a point on the bar */
  pivot: V3;
  at: (P: Pose) => V3;
  /** cm from the pivot: where the thick end starts, and where it stops */
  sleeve: [number, number];
  /** each plate: cm from the pivot, radius, thickness */
  plates: [number, number, number][];
  /** the way the plates stand from the lifter: seen from there they turn to glass */
  from: V3;
  /** a handle that rides on the bar, its z along it from the pivot */
  handle?: (kit: Kit, g: Object3D, of: Stuff | Material) => void;
}

const landmine = ({ pivot, at, sleeve: [thick, end], plates, from, handle }: Mine) => {
  const move = (b: Group) => (P: Pose) => lay(b, pivot, sub(at(P), pivot));
  return {
    build(kit: Kit, set: Group): Equipment {
      const [x, y, z] = pivot;
      const base = new Group();
      kit.box([x, 1, z], [26, 2, 26], 0.8, kit.frame, base);
      kit.rod([x, 1.8, z], [x, 2.6, z], 7, kit.steel, base, 28);
      kit.ball([x, y, z], 3, kit.steel, base);
      set.add(base);
      kit.weld(base, false);
      const b = new Group();
      const near = kit.screen(from);
      const [iron, edge, steel] = [near(kit.iron, 0.12), near(kit.ironEdge, 0.3), near(kit.steel, 0.35)];
      kit.rod([0, 0, 2], [0, 0, 24], 3, kit.frame, b, 24);
      kit.rod([0, 0, 24], [0, 0, thick], 1.4, kit.steel, b, 24);
      kit.rod([0, 0, thick - 2.4], [0, 0, thick], 3.4, kit.steel, b, 28);
      kit.rod([0, 0, thick], [0, 0, end], 2.3, kit.steel, b, 28);
      for (const [d, r, t] of plates) {
        const p = kit.plate(r, t, iron, edge);
        p.position.z = d;
        b.add(p);
      }
      const [d, , t] = plates[plates.length - 1];
      kit.rod([0, 0, d + t / 2 + 0.3], [0, 0, d + t / 2 + 2.4], 3.2, steel, b, 28);
      handle?.(kit, b, kit.steel);
      kit.weld(b);
      set.add(b);
      return { update: move(b) };
    },
    ghost(kit: Kit, set: Group, glass: Material) {
      const b = new Group();
      kit.rod([0, 0, 24], [0, 0, thick], 1.4, glass, b);
      kit.rod([0, 0, thick], [0, 0, end], 2.3, glass, b);
      for (const [d, r] of plates) kit.hoop([0, 0, d], r * 0.96, 0.9, glass, b);
      handle?.(kit, b, glass);
      kit.weld(b);
      set.add(b);
      return { group: b, update: move(b) };
    },
  };
};
/** the bar's own line, which a hand on it closes round */
const alongFrom =
  (pivot: V3, at: (P: Pose) => V3) =>
  (P: Pose): V3 =>
    norm(sub(at(P), pivot));

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag };
const SIDE = { yaw: 8, pitch: 5 };
const VIEWS: Lift3D['more'] = [
  { id: 'side', label: 'Side', yaw: 0, pitch: 3 },
  { id: 'front', label: 'Front', yaw: 90, pitch: 6 },
];
/** a pivot's own plate on the floor, kept in the picture where there's room */
const around = ([x, , z]: V3): V3[] => [
  [x - 13, 0, z],
  [x + 13, 0, z],
];

/* ---------- T-bar row: straddling the bar, a close handle under it ---------- */

const BEHIND: V3 = [-150, 5, 0];
/** how far up the bar the handle hangs */
const HANDLE = 176;
/** from the hip down to the skin between the legs, and the bar's own half */
const GROIN = 11.6;
/** The bar runs up between the legs and under the chest: the hands stop where it would touch either, easing in to it. */
function under(P: Pose): Pose {
  const h = hands(P);
  const [x, y] = sub(h, BEHIND);
  // the steepest it can lie: under the hips, and under each stretch of the trunk
  let most = (P.hip[1] - GROIN - BEHIND[1]) / (P.hip[0] - BEHIND[0]);
  for (let at = P.hip[0] + 8; at < P.neck[0] + 6; at += 3) {
    let up = BEHIND[1] + (at - BEHIND[0]) * most;
    for (let i = 0; i < 3; i++) up += Math.min(0, offTrunk(P, [at, up, 0])[1]) * 1.4;
    most = Math.min(most, (up - BEHIND[1]) / (at - BEHIND[0]));
  }
  // and its plates (14 cm) under the face
  const [hx, hy] = sub(P.head, BEHIND);
  const face = Math.atan2(hy, hx) - Math.asin(26.5 / Math.hypot(hx, hy));
  const [now, limit] = [Math.atan2(y, x), Math.min(Math.atan(most), face)];
  const eased = (now + limit - Math.hypot(now - limit, 0.03)) / 2;
  const r = dist(h, BEHIND);
  return nudge(P, [r * (Math.cos(eased) - Math.cos(now)), r * (Math.sin(eased) - Math.sin(now)), 0]);
}
const tbar = landmine({
  pivot: BEHIND,
  at: hands,
  // the plates ride ahead of the chest, not up into it
  sleeve: [205, 228],
  plates: [
    [211, 14, 4.6],
    [216, 14, 4.6],
  ],
  from: [1, 0, 0],
  // two grips along the bar, joined under it
  handle(kit, g, of) {
    for (const k of [-1, 1]) {
      kit.rod([k * 6, 0, HANDLE - 5.6], [k * 6, 0, HANDLE + 7], 1.5, of, g, 18);
      for (const e of [-5.6, 7]) {
        kit.ball([k * 6, 0, HANDLE + e], 1.5, of, g);
        kit.rod([k * 6, 0, HANDLE + e], [0, -3.4, HANDLE + e], 1.1, of, g, 14);
      }
    }
    kit.rod([0, -3.4, HANDLE - 5.6], [0, -3.4, HANDLE + 7], 1.3, of, g, 14);
  },
});
const tBarRow: Lift3D = {
  open: { yaw: 32, pitch: 9 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 6 }],
  grip: { bar: alongFrom(BEHIND, hands) },
  hold: under,
  build: tbar.build,
  ghost: tbar.ghost,
  travel: beside(28),
  arcs: [elbows, { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag }],
  marks: [atBack, 'high', 'low'],
  faults: {
    upright: { at: (P) => [P.neck], r: 11, arc: 'hip', view: SIDE },
    round: { at: (P) => [P.waist], r: 12, view: SIDE },
  },
  frame: [[6, 164, 0]],
  wide: around(BEHIND),
};

/* ---------- Meadows row: one arm, the bar off to its side ---------- */

const ASIDE: V3 = [34, 4, 200.5];
const REACH = 190;
const right = (P: Pose) => P.arms.R.h;
const meadowsBar = landmine({ pivot: ASIDE, at: right, sleeve: [160, 197], plates: [[168, 14, 4]], from: [0, 0, 1] });
const meadows: Lift3D = {
  open: { yaw: 48, pitch: 9 },
  more: VIEWS,
  one: 'R',
  grip: { bar: alongFrom(ASIDE, right), open: { L: 'fist' } },
  // the end of the bar swings round its pivot: out to the side a little as it rises
  hold(P) {
    const [x, y, z] = right(P);
    const out = ASIDE[2] - Math.sqrt(REACH ** 2 - (x - ASIDE[0]) ** 2 - (y - ASIDE[1]) ** 2);
    // (and the other hand rests on the knee, not beside it)
    return nudge(nudge(P, [0, 0, out - z], ['R']), [-0.5, 5.5, -6], ['L']);
  },
  build: meadowsBar.build,
  ghost: meadowsBar.ghost,
  travel: (P) => add(right(P), [0, 0, 6]),
  arcs: [elbows],
  marks: [atHip, 'high', 'low'],
  faults: {
    fault: { at: (P) => [P.neck], r: 11, view: SIDE },
    short: { at: (P) => [right(P)], r: 8, arc: 'elbow', view: SIDE },
  },
};

/* ---------- landmine press: half kneeling, one hand ---------- */

const AHEAD: V3 = [182, 4, 19];
const pressBar = landmine({ pivot: AHEAD, at: right, sleeve: [160, 197.5], plates: [[168, 14, 4]], from: [1, 0, 0] });
const press: Lift3D = {
  open: { yaw: 24, pitch: 9 },
  more: VIEWS,
  one: 'R',
  grip: { bar: alongFrom(AHEAD, right), open: { L: 'fist' } },
  build: pressBar.build,
  ghost: pressBar.ghost,
  travel: (P) => add(right(P), [0, 0, 6]),
  arcs: [elbows],
  marks: [atHead, 'high', 'low'],
  faults: {
    fault: { at: (P) => [P.neck], r: 11, view: SIDE },
    short: { at: (P) => [right(P)], r: 8, arc: 'elbow', view: SIDE },
  },
  wide: around(AHEAD),
};

export const LIFTS: Record<string, Lift3D> = {
  'landmine-t-bar-row': tBarRow,
  'meadows-row': meadows,
  'landmine-press': press,
};
