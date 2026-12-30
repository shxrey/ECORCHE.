import type { Object3D } from 'three';
import type { Pose } from '../../body';
import { DEG, madd, type V3 } from '../../math';
import type { Kit } from '../gear';

/**
 * What a lifter lies or sits on, and the posts a bar is racked on. Pads sit
 * where the 3D body's skin rests, a few cm off the flat drawings' (whose
 * lifter is thinner), so nobody floats over a pad or sinks into it.
 */

/** a foot across the floor, with a rubber cap at each end */
export function foot(kit: Kit, g: Object3D, x: number, w: number) {
  kit.beam([x, 3, -w / 2], [x, 3, w / 2], 6, 5, kit.frame, g);
  for (const k of [-1, 1]) kit.box([x, 2.8, (k * w) / 2], [6.6, 5.6, 2.4], 0.8, kit.rubber, g);
}

/** A flat bench, its pad's top at `top`: a spine under the pad on two feet. */
export function flatBench(kit: Kit, g: Object3D, top: number, { from = -81, to = 37, wide = 28 } = {}) {
  kit.padAt([(from + to) / 2, top, 0], to - from, wide, 7, g);
  const under = top - 11.6;
  kit.beam([from + 7, under, 0], [to - 7, under, 0], 6, 6, kit.frame, g);
  for (const [x, w] of [
    [from + 15, 46],
    [to - 13, 40],
  ]) {
    kit.beam([x, 1, 0], [x, under + 0.6, 0], 6, 6, kit.frame, g);
    foot(kit, g, x, w);
  }
  kit.beam([from + 15, 13, 0], [to - 13, 13, 0], 4, 4, kit.frame, g);
}

/**
 * A pad along a back that leans, and the way to a point on its frame: `u` cm
 * along it from the hip (toward the head is negative), `n` cm out of it. The
 * pad's top is `off` cm behind the hip, and it tips `tip` degrees, its feet
 * end up.
 */
export function backPad(kit: Kit, g: Object3D, hip: V3, tip: number, from: number, to: number, off: number, wide = 28): (u: number, n: number) => V3 {
  const [c, s] = [Math.cos(tip * DEG), Math.sin(tip * DEG)];
  const at = (u: number, n: number): V3 => [hip[0] + u * c - n * s, hip[1] + u * s + n * c, 0];
  kit.padAt(at((from + to) / 2, -off), to - from, wide, 7, g, tip);
  kit.beam(at(from + 8, -off - 10.4), at(to - 8, -off - 10.4), 5, 5, kit.frame, g);
  return at;
}

/** A seat on its post, its back leg `back` cm along the floor, and a brace up to `brace` on the back pad's frame. */
export function seat(kit: Kit, g: Object3D, at: V3, long: number, back: number, brace?: V3, wide = 32) {
  const [x, top] = at;
  kit.padAt(at, long, wide, 7, g);
  kit.beam([x, 1, 0], [x, top - 8, 0], 7, 7, kit.frame, g);
  kit.beam([back, 3, 0], [x + 12, 3, 0], 6, 6, kit.frame, g);
  foot(kit, g, back, 44);
  foot(kit, g, x + 12, 26);
  if (brace) kit.beam([brace[0] - 6, 3, 0], brace, 6, 6, kit.frame, g);
}

/** An incline bench: its pad tipped `tip` degrees under someone whose hips are `hip` cm up, its top end `from` cm along it, and its seat. */
export function incline(kit: Kit, g: Object3D, tip: number, from = -84, hip = 50) {
  const at = backPad(kit, g, [0, hip, 0], tip, from, -6, 11.4);
  seat(kit, g, [8, hip - 11, 0], 33, -62, at(-58, -21.4));
}

/** A seat with an upright back, for hips 55 cm up. */
export function upright(kit: Kit, g: Object3D, tip = -82, from = -58) {
  const at = backPad(kit, g, [0, 55, 0], tip, from, -7, 10.8);
  seat(kit, g, [10, 44, 0], 40, -40, at(-34, -20.8));
}

/** A preacher bench: the arm pad starts at the chest and runs down past the elbows, `from` to `to` cm along it, in front of its seat. */
export function preacher(kit: Kit, g: Object3D, tip: number, from: number, to: number, wide: number) {
  const at = backPad(kit, g, [0, 56, 0], tip, from, to, -37.8, wide);
  kit.beam([at(25, 28)[0], 1, 0], at(25, 28), 6, 6, kit.frame, g);
  kit.padAt([-2, 44.8, 0], 34, 32, 7, g);
  kit.beam([-4, 1, 0], [-4, 37, 0], 7, 7, kit.frame, g);
  kit.beam([-20, 3, 0], [54, 3, 0], 6, 6, kit.frame, g);
  for (const x of [-20, 54]) foot(kit, g, x, 42);
}

/** A bench across the lifter: the middle of its pad at `x`, its top at `top`. */
export function crossBench(kit: Kit, g: Object3D, x: number, top: number, { wide = 108, deep = 30 } = {}) {
  const half = wide / 2;
  kit.padAt([x, top, 0], deep, wide, 7, g);
  kit.beam([x, top - 11.6, 8 - half], [x, top - 11.6, half - 8], 6, 6, kit.frame, g);
  for (const k of [-1, 1]) {
    const z = k * (half - 16);
    const [a, b] = [x - deep / 2 - 4, x + deep / 2 + 2];
    kit.beam([x, 1, z], [x, top - 11, z], 6, 6, kit.frame, g);
    kit.beam([a, 3, z], [b, 3, z], 6, 5, kit.frame, g);
    for (const e of [a, b]) kit.box([e, 2.8, z], [2.4, 5.6, 6.6], 0.8, kit.rubber, g);
  }
  kit.beam([x, 13, 16 - half], [x, 13, half - 16], 4, 4, kit.frame, g);
}

/** An incline bench under someone lying face down on it: its pad along the trunk's front, `from` to `to` cm up it from the hips. */
export function proneBench(kit: Kit, g: Object3D, { hip, thorax: { u, f } }: Pose, { from = -12, to = 44, wide = 26, off = 12.2 } = {}) {
  const at = (a: number, n: number) => madd(madd(hip, u, a), f, off + n);
  kit.padAt(at((from + to) / 2, 0), to - from, wide, 7, g, Math.atan2(u[1], u[0]) / DEG);
  kit.beam(at(from + 8, 10.4), at(to - 8, 10.4), 5, 5, kit.frame, g);
  const top = at(26, 10.4);
  const [x] = top;
  kit.beam([x, 1, 0], top, 6, 6, kit.frame, g);
  kit.beam([x - 46, 3, 0], [x + 26, 3, 0], 6, 6, kit.frame, g);
  kit.beam([x - 42, 3, 0], at(from + 12, 10.4), 5, 5, kit.frame, g);
  foot(kit, g, x - 46, 40);
  foot(kit, g, x + 26, 40);
}

/** The posts a bar comes off, `z` cm out, with a hook on each at `hook`: whichever is in the way turns to glass. */
export function uprights(kit: Kit, g: Object3D, x: number, hook: number, z = 57) {
  for (const k of [-1, 1]) {
    const near = kit.screen([0, 0, k]);
    const frame = near(kit.frame, 0.12);
    kit.beam([x, 0, k * z], [x, hook + 12, k * z], 6, 6, frame, g);
    kit.beam([x + 2, hook, k * z], [x + 9.4, hook, k * z], 3, 4, frame, g);
    kit.beam([x + 9, hook - 1.4, k * z], [x + 9, hook + 5, k * z], 1.6, 4, frame, g);
  }
  kit.beam([x, 3, -z - 5], [x, 3, z + 5], 6, 6, kit.frame, g);
}

/** A block to stand on, its top at `at`: a step, or a box to step up on. */
export function step(kit: Kit, g: Object3D, [x, y, z]: V3, long: number, wide: number) {
  kit.box([x, y / 2, z], [long, y, wide], 1.2, kit.frame, g);
  kit.box([x, y - 0.3, z], [long - 3, 0.8, wide - 3], 0.3, kit.rubber, g);
}

/** An upright to hold, its foot reaching away along x and z. */
export function post(kit: Kit, g: Object3D, [x, top, z]: V3, [dx, dz]: [number, number]) {
  kit.rod([x, 3, z], [x, top, z], 1.9, kit.steel, g);
  kit.ball([x, top, z], 2.5, kit.rubber, g);
  const [ex, ez] = [x + dx, z + dz];
  kit.beam([x, 3, z], [ex, 3, ez], 6, 5, kit.frame, g);
  // the cross-piece at the far end
  const l = Math.hypot(dx, dz);
  const [cx, cz] = [(-dz / l) * 23, (dx / l) * 23];
  kit.beam([ex - cx, 3, ez - cz], [ex + cx, 3, ez + cz], 6, 5, kit.frame, g);
  kit.box([x, 2.6, z], [9, 5.2, 9], 0.8, kit.rubber, g);
}
