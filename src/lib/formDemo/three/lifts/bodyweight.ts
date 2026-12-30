import { Group, type Object3D } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { add, angleAt, clamp, madd, neg, norm, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Equipment, Lift3D } from '../lift';
import { nudge, swungOver } from '../settle';
import { foot } from './benches';

/** What the bodyweight lifts share: the lifter moved as one piece, a mat, the pull-up station, the dip bars, and a dip belt with its plate. */

const Z: V3 = [0, 0, 1];
export const X: V3 = [1, 0, 0];
export const k = (s: Side) => (s === 'R' ? 1 : -1);

/* ---------- the lifter ---------- */

/** The whole lifter, feet and all, moved by so much. */
export function carry(P: Pose, by: V3): Pose {
  const pt = (p: V3) => add(p, by);
  const both = <T>(f: (s: Side) => T) => ({ R: f('R'), L: f('L') });
  return {
    ...P,
    hip: pt(P.hip),
    base: pt(P.base),
    waist: pt(P.waist),
    neck: pt(P.neck),
    neckTop: pt(P.neckTop),
    head: pt(P.head),
    shoulder: both((s) => pt(P.shoulder[s])),
    hipJoint: both((s) => pt(P.hipJoint[s])),
    arms: both((s) => ({ ...P.arms[s], s: pt(P.arms[s].s), e: pt(P.arms[s].e), w: pt(P.arms[s].w), h: pt(P.arms[s].h) })),
    legs: both((s) => {
      const L = P.legs[s];
      return { ...L, hip: pt(L.hip), knee: pt(L.knee), ankle: pt(L.ankle), heel: pt(L.heel), ball: pt(L.ball), toe: pt(L.toe) };
    }),
  };
}

/**
 * A hand flat on the floor or a bench bends back at the wrist, and a straight
 * arm ends a few cm sooner than one that ends in the drawing's fist. So the
 * body comes up a little less far over its feet: `deg` less at the top (the
 * shoulders `high` cm up), and as in the drawing at the bottom (`low`).
 */
export const lower = (P: Pose, feet: V3, deg: number, [low, high]: readonly [number, number]): Pose => swungOver(P, feet, deg * clamp((P.shoulder.R[1] - low) / (high - low), 0, 1));

/** The elbow measured to the wrist, for a hand that's bent back at it. */
export const toWrist: Lift3D['arcs'][number]['at'] = (P, s) => [P.arms[s].s, P.arms[s].e, P.arms[s].w];
export const elbowBend = (P: Pose) => angleAt(...toWrist(P, 'R'));

/** A kneeling foot, its instep on the floor: pointed as far as a foot goes. */
export const POINTED: { dir: V3; up: V3 } = { dir: [-0.85, -0.527, 0], up: [0.527, -0.85, 0] };

/** Folded arms, one forearm over the other: the flat drawings fold them through each other. */
export function overlapped(P: Pose): Pose {
  const by = (u: number, f: number): V3 => add(madd([0, 0, 0], P.thorax.u, u), madd([0, 0, 0], P.thorax.f, f));
  return nudge(nudge(P, by(-5, 1.5), ['R']), by(-14, -1.5), ['L']);
}

/* ---------- equipment ---------- */

/** Equipment that stays where it is. */
export const still =
  (make: (kit: Kit, g: Group, start: Pose) => void) =>
  (kit: Kit, set: Group, start: Pose): Equipment => {
    const g = new Group();
    make(kit, g, start);
    set.add(g);
    kit.weld(g, false);
    return { update() {} };
  };

/** A thin exercise mat along the floor, from `from` to `to`: its top is `MAT` up. */
export const MAT = 1.2;
export function mat(kit: Kit, g: Object3D, from: number, to: number, wide = 62) {
  kit.box([(from + to) / 2, MAT / 2, 0], [to - from, MAT, wide], 0.5, kit.pad, g);
}

/** how far out the station's sides are */
const SIDES_AT = 61;
interface Station {
  /** the height of the bar */
  y: number;
  /** where its uprights stand, ahead of the lifter (+) or behind: the side that isn't looked at from */
  posts: number;
  /** two handles to pull between, `z` cm out, instead of a bar in the hands */
  handles?: number;
}
/** where a station's crossbar is when it carries handles: ahead of the face */
const CROSS = 21;
/** A free-standing pull-up station: two sides, each an upright with an arm, and a bar across them over the lifter's head. */
export function station(kit: Kit, g: Object3D, { y, posts, handles }: Station) {
  const x = handles ? CROSS : 0;
  const way = Math.sign(posts);
  for (const s of [-1, 1]) {
    const z = s * SIDES_AT;
    const near = kit.screen(norm([posts * 0.6, 0, z]));
    const over = kit.screen([0, 0, s]);
    const frame = near(kit.frame, 0.12);
    kit.beam([posts, 1, z], [posts, y + 3, z], 7, 6, frame, g);
    kit.beam([posts + way * 3.4, y, z], [x - way * 3.4, y, z], 6, 6, over(kit.frame, 0.12), g);
    // a brace into the corner, and a long foot under it all
    kit.beam([posts, y - 24, z], [posts - way * 21, y - 2, z], 4, 4, frame, g);
    kit.beam([posts + way * 14, 3, z], [-way * 30, 3, z], 7, 6, kit.frame, g);
    for (const e of [posts + way * 14, -way * 30]) kit.box([e, 2.8, z], [2.4, 5.6, 7.6], 0.8, kit.rubber, g);
  }
  kit.beam([posts, 3, -SIDES_AT], [posts, 3, SIDES_AT], 6, 6, kit.frame, g);
  kit.rod([x, y, -SIDES_AT], [x, y, SIDES_AT], 1.6, kit.steel, g, 24);
  if (!handles) return;
  for (const s of [-1, 1]) {
    kit.rod([CROSS, y, s * handles], [-11, y, s * handles], 1.3, kit.steel, g);
    kit.rod([9, y, s * handles], [-10, y, s * handles], 1.6, kit.rubber, g);
    kit.ball([-10.6, y, s * handles], 1.9, kit.rubber, g);
  }
}

/** Two bars to dip between, `z` cm out and `y` up, their posts ahead of the lifter (+) or behind. */
export function dipBars(kit: Kit, g: Object3D, y: number, z: number, posts: number) {
  const way = Math.sign(posts);
  for (const s of [-1, 1]) {
    const near = kit.screen(norm([posts * 0.8, 0, s * z]));
    kit.rod([posts, y, s * z], [-way * 26, y, s * z], 1.9, kit.steel, g, 24);
    kit.rod([way * 15, y, s * z], [-way * 25, y, s * z], 2.15, kit.rubber, g, 24);
    kit.ball([-way * 26, y, s * z], 2.2, kit.rubber, g);
    kit.beam([posts, 1, s * z], [posts, y + 3, s * z], 6, 6, near(kit.frame, 0.14), g);
    kit.beam([posts, y - 22, s * z], [posts - way * 19, y - 2, s * z], 3.6, 3.6, near(kit.frame, 0.14), g);
    kit.beam([posts + way * 12, 3, s * z], [-way * 34, 3, s * z], 6, 6, kit.frame, g);
  }
  kit.beam([posts, y * 0.5, -z], [posts, y * 0.5, z], 5, 5, kit.frame, g);
  for (const e of [posts + way * 12, -way * 34]) foot(kit, g, e, 2 * z + 14);
}

/* ---------- a dip belt ---------- */

interface Hung {
  /** from the hips to the middle of the plate: ahead of them, and down */
  ahead: number;
  down: number;
}
const PLATE = 13;
/** A dip belt: a wide band round the hips and a plate on its chain, hanging straight down between the thighs. */
export function dipBelt(kit: Kit, set: Group, { ahead, down }: Hung): (P: Pose) => void {
  const belt = kit.cuff(16, 7.4);
  const plate = kit.plate(PLATE, 2.6);
  set.add(belt, plate);
  const chains = SIDES.map(() => kit.cableLine(set, 0.55, kit.steel));
  return (P) => {
    const { u, f, r } = P.pelvis;
    const mid = madd(madd(P.hip, u, 8.4), f, 3.6);
    lay(belt, mid, norm(madd(u, f, 0.12)), neg(f));
    belt.scale.set(1.03, 0.68, 1);
    const at = add(P.hip, [ahead, -down, 0]);
    plate.position.set(...at);
    // the chain runs from one side of the belt, through the plate's hole, to the other
    SIDES.forEach((s, i) => chains[i](madd(madd(madd(mid, f, 10), u, -2.6), r, 6.5 * k(s)), madd(at, Z, 1.7 * k(s))));
  };
}

/* ---------- the overlay ---------- */

export const SIDE = { yaw: 8, pitch: 5 };
/** The angle a leg has swung up from hanging straight down, about the hip. */
export const legsUp = (label: string, to: 'knee' | 'ankle'): Lift3D['arcs'][number] => ({
  id: 'hip',
  label,
  at: (P, s) => [add(P.legs[s].hip, [0, -30, 0]), P.legs[s].hip, P.legs[s][to]],
  r: 15,
  tag: (P, s) => add(P.legs[s].hip, [23, -21, 3 * k(s)]),
});
/** The hip as the numbers under these lifts measure it: from the trunk's line to the working thigh. */
export const hipArc: Lift3D['arcs'][number] = { id: 'hip', label: 'Hip', at: (P) => [P.neck, P.hip, P.legs.R.knee], r: 14, tag: (P) => madd(P.hip, P.pelvis.f, -20) };
/** How far the ribs have curled from the pelvis's line. */
export const spine: Lift3D['arcs'][number] = { id: 'spine', label: 'Spine', at: (P) => [madd(P.waist, P.pelvis.u, 30), P.waist, madd(P.waist, P.thorax.u, 30)], r: 26, tag: (P) => madd(P.waist, P.pelvis.f, -24) };
