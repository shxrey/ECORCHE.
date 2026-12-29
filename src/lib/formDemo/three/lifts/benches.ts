import type { Object3D } from 'three';
import { DEG, type V3 } from '../../math';
import type { Kit } from '../gear';

/**
 * What a lifter lies or sits on, and the posts a bar is racked on. Pads sit
 * where the 3D body's skin rests, a few cm off the flat drawings' (whose
 * lifter is thinner), so nobody floats over a pad or sinks into it.
 */

/** a foot across the floor, with a rubber cap at each end */
function foot(kit: Kit, g: Object3D, x: number, w: number) {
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
