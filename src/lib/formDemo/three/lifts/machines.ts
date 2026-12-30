import { Group, type Object3D } from 'three';
import { leg as legTo, type Leg, type Pose, type Side } from '../../body';
import { add, angleBetween, cross, DEG, dist, dot, madd, mix3, norm, rot, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { foot } from './benches';
import { tower } from './cables';
import { knee, kneeTag } from './parts';

/**
 * What the leg machines share: pads that meet the 3D body where its skin is,
 * foam rollers, foot plates, weight plates on pegs, and parts that move with
 * the lifter as one piece.
 */

const Z: V3 = [0, 0, 1];
export const at = (p: V3, z: number): V3 => [p[0], p[1], z];

/* ---------- parts that move ---------- */

/**
 * A part that moves with the lifter in one piece (a sled, a lever with its
 * pads): made where it stands at `start`, then carried by a point and a
 * direction, both in the machine's own plane.
 */
export function riding(parent: Object3D, start: Pose, by: (P: Pose) => [at: V3, along: V3]): { g: Group; move: (P: Pose) => void } {
  const g = new Group();
  parent.add(g);
  const turn = (d: V3) => Math.atan2(d[1], d[0]);
  const [from, dir] = by(start);
  return {
    g,
    move(P) {
      const [to, along] = by(P);
      const a = turn(along) - turn(dir);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      g.rotation.z = a;
      g.position.set(to[0] - c * from[0] + s * from[1], to[1] - s * from[0] - c * from[1], to[2] - from[2]);
    },
  };
}

/* ---------- pads ---------- */

/** A pad facing `out` (in the machine's plane), the middle of its face at `face`: l long, w wide, t thick. */
export const pad = (kit: Kit, g: Object3D, face: V3, out: V3, l: number, w: number, t = 7) => kit.padAt(face, l, w, t, g, Math.atan2(out[1], out[0]) / DEG - 90);

/** how far behind the line through the trunk its skin is, at the hips and at the shoulder blades (48 cm up), cm */
const SEAT = 11.8;
const BLADES = 7;
/**
 * A back pad that the hips and the shoulder blades both rest on, `from` to
 * `to` cm up the trunk from the hips. Gives the way to points on it: so far
 * up, and so far behind its face.
 */
export function backrest(kit: Kit, g: Object3D, { hip, thorax: { u, f } }: Pose, from: number, to: number, wide = 32): (up: number, behind: number) => V3 {
  const low = madd(hip, f, -SEAT);
  const along = norm(sub(madd(madd(hip, u, 48), f, -BLADES), low));
  const out = cross(along, Z);
  const on = (up: number, behind: number) => madd(madd(low, along, up), out, -behind);
  pad(kit, g, on((from + to) / 2, 0), out, to - from, wide);
  kit.beam(on(from + 6, 10.4), on(to - 6, 10.4), 5, 5, kit.frame, g);
  return on;
}

/** A foam roller lying across the lifter, `half` cm either side of its middle. */
export function roller(kit: Kit, g: Object3D, mid: V3, half: number, r = 5) {
  const end = (z: number): V3 => add(mid, [0, 0, z]);
  kit.rod(end(-half), end(half), r, kit.pad, g, 30);
  for (const k of [-1, 1]) {
    kit.hoop(end(k * (half - 0.2)), r - 0.1, 0.34, kit.stitch, g);
    kit.rod(end(k * half), end(k * (half + 1)), r - 0.9, kit.rubber, g, 30);
    kit.rod(end(k * (half + 1)), end(k * (half + 1.9)), 1.9, kit.steel, g, 16);
  }
}

/** The pads on the shoulders of a squat machine, and the frame that carries them over from behind the back: `on` is the back pad's own. */
export function yoke(kit: Kit, g: Object3D, { neck, thorax: { u, f } }: Pose, on: (up: number, behind: number) => V3) {
  const spot = (up: number, ahead: number, z: number) => at(madd(madd(neck, u, up), f, ahead), z);
  kit.beam(spot(11.4, -13, -22), spot(11.4, -13, 22), 4.6, 4.6, kit.frame, g);
  kit.beam(on(52, 10.4), spot(11.4, -13, 0), 5, 5, kit.frame, g);
  for (const k of [-1, 1]) {
    pad(kit, g, spot(2.4, 1, k * 15), [-u[0], -u[1], 0], 18, 12, 6);
    kit.beam(spot(11.4, -13, k * 15), spot(11.4, 8, k * 15), 4, 4, kit.frame, g);
  }
  return spot;
}

/** A pad whose face runs from `a` to `b` in the machine's plane, its padding on the left of that way. */
export const padFrom = (kit: Kit, g: Object3D, a: V3, b: V3, w: number, t = 7) => pad(kit, g, mix3(a, b, 0.5), rot(sub(b, a), Z, 90), dist(a, b), w, t);

/* ---------- a roller on a lever ---------- */

interface Lever {
  /** what it turns about, in line with the joint that works */
  axle: V3;
  /** the bone that presses on its roller, from the joint nearer the hips to the one farther off */
  bone: (P: Pose) => [from: V3, to: V3];
  /** where on that bone, cm from its start, and which side of it */
  reach: number;
  on: 'front' | 'back';
  /** how thick the leg is there, from its middle line, cm */
  skin: number;
  /** the middle of the roller, how far it reaches either side of that, and its radius */
  mid?: number;
  half?: number;
  r?: number;
  /** where its arms are, cm to the side: whichever is in front of the leg turns to glass */
  arms: number[];
  /** what else is on it: made where the lever stands in the stretch */
  more?: (g: Object3D, end: V3) => void;
}

/**
 * A roller pressed by a leg, on a lever that turns about the joint. Where the
 * joint strays from the axle, the roller stays on the lever's own circle and
 * slides along the leg, as it does. `turned` is how far the lever has turned
 * from where it starts, degrees.
 */
export function lever(kit: Kit, set: Object3D, start: Pose, { axle, bone, reach, on, skin, mid = 0, half = 20, r = 5, arms, more }: Lever): { move: (P: Pose) => void; turned: (P: Pose) => number } {
  /** a point beside the bone, and the way along it */
  const beside = (P: Pose): [V3, V3] => {
    const [a, b] = bone(P);
    const down = norm(sub(at(b, 0), at(a, 0)));
    return [madd(at(a, 0), rot(down, Z, on === 'front' ? 90 : -90), skin + r - 0.4), down];
  };
  const [first, way] = beside(start);
  const far = dist(axle, madd(first, way, reach));
  const where = (P: Pose): V3 => {
    const [from, down] = beside(P);
    const gap = sub(at(axle, 0), from);
    const along = dot(gap, down);
    return madd(from, down, along + Math.sqrt(Math.max(0, far * far - dot(gap, gap) + along * along)));
  };
  const { g, move } = riding(set, start, (P) => [axle, sub(where(P), axle)]);
  const end = where(start);
  roller(kit, g, at(end, mid), half, r);
  for (const z of arms) {
    const near = kit.screen([0, 0, Math.sign(z)]);
    const [frame, iron] = [near(kit.frame, 0.3), near(kit.iron, 0.3)];
    kit.beam(at(axle, z), at(end, z), 5, 3, frame, g);
    kit.rod(at(axle, z - 2), at(axle, z + 2), 4.6, iron, g, 28);
    kit.rod(at(end, z), at(end, mid + Math.sign(z - mid) * half), 1.5, near(kit.steel, 0.3), g, 14);
  }
  more?.(g, end);
  kit.weld(g);
  return { move, turned: (P) => angleBetween(sub(where(P), axle), sub(end, axle)) };
}
/** Its bone for the leg machines: the shin; and how thick that is low down, in front and over the tendon behind. */
export const shin = (P: Pose): [V3, V3] => [P.legs.R.knee, P.legs.R.ankle];
export const SHIN = { front: 3.6, back: 4.7 };

/* ---------- feet, frames and weights ---------- */

/** A slab whose top's middle is at `top`, facing `out`. */
export function slab(kit: Kit, g: Object3D, top: V3, out: V3, [l, t, w]: V3, of = kit.frame) {
  const n = norm(out);
  const o = kit.box(madd(top, n, -t / 2), [l, t, w], Math.min(1, t * 0.4), of, g);
  o.rotation.z = Math.atan2(n[1], n[0]) - Math.PI / 2;
  return o;
}

/** A plate for the feet: a steel slab, a rubber tread, and ribs across it for grip. */
export function footplate(kit: Kit, g: Object3D, top: V3, out: V3, l: number, w: number) {
  const n = norm(out);
  const along: V3 = [n[1], -n[0], 0];
  slab(kit, g, madd(top, n, -0.7), n, [l, 3, w]);
  slab(kit, g, madd(top, n, -0.2), n, [l - 3, 0.8, w - 3], kit.rubber);
  const ribs = Math.floor((l - 8) / 6);
  for (let i = 0; i <= ribs; i++) slab(kit, g, madd(top, along, (i - ribs / 2) * 6), n, [0.7, 0.5, w - 7], kit.frame);
}

/** A machine's base: a tube along the floor from `a` to `b`, on a foot across each end. */
export function base(kit: Kit, g: Object3D, a: number, b: number, wide: [number, number] = [56, 56]) {
  kit.beam([a, 3, 0], [b, 3, 0], 7, 6, kit.frame, g);
  foot(kit, g, a, wide[0]);
  foot(kit, g, b, wide[1]);
}

/** Weight plates on a peg each side, the first `z` cm out: whichever is in the way turns to glass. */
export function loaded(kit: Kit, g: Object3D, hub: V3, z: number, { r = 22.5, count = 1, thick = 4.6, from = z - 7 } = {}) {
  for (const k of [-1, 1]) {
    const near = kit.screen([0, 0, k]);
    const out = (d: number) => at(hub, k * d);
    const last = z + count * thick;
    kit.rod(out(from), out(last + 5), 2.4, near(kit.steel, 0.3), g, 24);
    kit.rod(out(z - 1.4), out(z), 4, near(kit.steel, 0.3), g, 24);
    for (let i = 0; i < count; i++) {
      const p = kit.plate(r, thick, near(kit.iron, 0.1), near(kit.ironEdge, 0.1));
      p.position.set(...out(z + (i + 0.5) * thick));
      g.add(p);
    }
    kit.hoop(out(last - 0.35), r * 0.985, 0.3, near(kit.ironEdge, 0.5), g);
  }
}

/**
 * A weight stack at the lifter's left, for a machine with a pin: gives how to
 * lift its plates so many cm. It turns to glass when it's in the way.
 */
export function stackBeside(kit: Kit, set: Object3D, x: number, z = -48, top = 118, yaw = 90): (by: number) => void {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw * DEG;
  set.add(g);
  const { raise, steel } = tower(kit, g, { x: 0, top, wide: 17, from: [x * 0.2, 0, z] });
  kit.pulley([0, top - 7, 0], 4, g, steel);
  kit.weld(g, false);
  const up = kit.cableLine(g);
  return (by) => up(raise(by), [0, top - 8, 0]);
}

/* ---------- the lifter ---------- */

/** The hip's angle as the numbers under the leg machines give it: the trunk's line to the thigh. */
export const hipOpen: Lift3D['arcs'][number] = { id: 'hip', label: 'Hip', at: (P) => [P.neck, P.hip, P.legs.R.knee], r: 15, tag: (P) => madd(P.hip, norm(add(P.thorax.u, norm(sub(P.legs.R.knee, P.legs.R.hip)))), 30) };
export const kneeOf: Lift3D['arcs'][number] = { id: 'knee', label: 'Knee', at: knee, r: 12, tag: kneeTag };

/** Sets the feet down somewhere else, the knees pointing where they did. */
export function refoot(P: Pose, to: (L: Leg, s: Side) => { ankle: V3; dir: V3; up: V3 } | null): Pose {
  const one = (s: Side): Leg => {
    const L = P.legs[s];
    const now = to(L, s);
    return now ? legTo(P, s, { ...now, knee: sub(L.knee, mix3(L.hip, L.ankle, 0.5)) }) : L;
  };
  return { ...P, legs: { R: one('R'), L: one('L') } };
}

/** The toes flat along `ahead` (an edge they press on) while the heel goes up and down. */
export const toesOn = (P: Pose, ahead: V3): Pose => {
  const flat = (L: Leg): Leg => ({ ...L, toe: madd(madd(L.ball, L.up, 0.6), ahead, 6.5) });
  return { ...P, legs: { R: flat(P.legs.R), L: flat(P.legs.L) } };
};
