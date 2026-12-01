/**
 * Small 3D maths for the form demos (U2 in the redesign review).
 *
 * World axes, in about centimetres: x is the way the lifter faces, y is up
 * (the floor is y = 0) and z is the lifter's right. Right-handed, so a
 * rotation by a positive angle follows the right-hand rule.
 */

export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];

export const DEG = Math.PI / 180;

export const v3 = (x: number, y: number, z = 0): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
/** a + b·k */
export const madd = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3) => len(sub(a, b));
export const norm = (a: V3): V3 => {
  const l = len(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
};
export const neg = (a: V3): V3 => [-a[0], -a[1], -a[2]];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
/** 0 → 1 with soft ends. */
export const smooth = (u: number) => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
/** 0 below e0, 1 above e1, smooth between. */
export const sstep = (e0: number, e1: number, x: number) => smooth((x - e0) / (e1 - e0));
/** Part of v across k (k a unit vector): v with its k part removed. */
export const across = (v: V3, k: V3): V3 => madd(v, k, -dot(v, k));

/** Rotates v about the unit axis k by deg degrees (right-hand rule). */
export function rot(v: V3, k: V3, deg: number): V3 {
  const a = deg * DEG;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const kv = cross(k, v);
  const kd = dot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
}

/** The angle at b between the lines to a and to c, in degrees. */
export function angleAt(a: V3, b: V3, c: V3): number {
  const u = norm(sub(a, b));
  const w = norm(sub(c, b));
  return Math.acos(clamp(dot(u, w), -1, 1)) / DEG;
}

/** The angle between two directions, in degrees. */
export const angleBetween = (a: V3, b: V3) => Math.acos(clamp(dot(norm(a), norm(b)), -1, 1)) / DEG;

/**
 * Two-bone reach: from the root s, a bone of length l1 then one of l2 toward
 * the target t, the middle joint bent toward the pole direction. A target out
 * of reach is pulled in along the line (the limb goes straight).
 */
export function reach(s: V3, t: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3; bend: V3 } {
  let d = sub(t, s);
  let dl = len(d);
  const max = l1 + l2 - 0.01;
  const min = Math.abs(l1 - l2) + 0.01;
  if (dl > max) {
    d = mul(d, max / dl);
    dl = max;
  } else if (dl < min) {
    d = dl > 1e-6 ? mul(d, min / dl) : [0, -min, 0];
    dl = min;
  }
  const end = add(s, d);
  const u = mul(d, 1 / dl);
  const a = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl);
  const r = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let pp = across(pole, u);
  pp = len(pp) > 1e-6 ? norm(pp) : norm(across([0, 0, 1], u));
  // bend: the way the middle joint sticks out from the root–end line (the elbow's point, the kneecap's front)
  return { mid: madd(madd(s, u, a), pp, r), end, bend: pp };
}

/** The x in [lo, hi] where f(x) = 0 (f rising or falling through it), by halving. */
export function solve(f: (x: number) => number, lo: number, hi: number, steps = 30): number {
  let a = lo;
  let b = hi;
  const fa = f(a);
  for (let i = 0; i < steps; i++) {
    const m = (a + b) / 2;
    if (f(m) > 0 === fa > 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** A point on a circle: centre c, in the plane of unit vectors e1, e2, at deg degrees from e1 toward e2. */
export const onCircle = (c: V3, e1: V3, e2: V3, r: number, deg: number): V3 =>
  madd(madd(c, e1, r * Math.cos(deg * DEG)), e2, r * Math.sin(deg * DEG));
