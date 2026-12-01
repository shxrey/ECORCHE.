import { box, capsule, disc, path, type Canvas } from './draw';
import { cross, madd, norm, sub, type V3 } from './math';

/**
 * Gym equipment the demos share: bars, dumbbells, benches, cable columns.
 * Each piece goes into the canvas with its own depth, so the lifter's near
 * hand can sit in front of a bar and the far one behind it.
 */

/** A barbell centred at c along axis: the bar, the sleeves and the plates (offset from the middle, radius, thickness). */
export function barbell(cv: Canvas, c: V3, axis: V3 = [0, 0, 1], opts: { half?: number; sleeve?: number; plates?: [number, number, number][]; z?: number } = {}) {
  const a = norm(axis);
  const half = opts.half ?? 108;
  const sleeve = opts.sleeve ?? 78;
  const plates = opts.plates ?? [
    [83, 22.5, 4.6],
    [88, 22.5, 4.6],
  ];
  const z = opts.z ?? cv.depth(c);
  cv.push(z - 0.4, path('fd-metal', capsule(cv, madd(c, a, -sleeve), 1.3, madd(c, a, sleeve), 1.3)));
  for (const k of [-1, 1]) {
    const end = madd(c, a, k * half);
    const start = madd(c, a, k * (sleeve - 2));
    cv.push(cv.depth(madd(c, a, k * (sleeve + half) / 2)), path('fd-metal', capsule(cv, start, 2.2, end, 2.2)));
    for (const [off, r, th] of plates) {
      const pc = madd(c, a, k * off);
      cv.push(cv.depth(pc) + 0.1, path('fd-plate', disc(cv, pc, a, r, th)));
    }
  }
}

/** A dumbbell centred at c (the middle of the handle) along axis. */
export function dumbbell(cv: Canvas, c: V3, axis: V3, opts: { half?: number; r?: number; z?: number } = {}) {
  const a = norm(axis);
  const half = opts.half ?? 16;
  const r = opts.r ?? 8.5;
  const z = opts.z ?? cv.depth(c);
  cv.push(z - 0.3, path('fd-metal', capsule(cv, madd(c, a, -half + 3), 1.6, madd(c, a, half - 3), 1.6)));
  for (const k of [-1, 1]) {
    const hc = madd(c, a, k * (half - 1.5));
    cv.push(z - 0.2 + k * 0.01, path('fd-plate fd-db', disc(cv, hc, a, r, 6.5)));
  }
}

/** A flat bench pad: the middle of its top surface at c, running along `along`, tipped by its own up. */
export function benchPad(cv: Canvas, top: V3, along: V3, up: V3 = [0, 1, 0], length = 120, width = 28, thick = 7, z?: number) {
  const ax = norm(along);
  const ay = norm(up);
  const az = norm(cross(ax, ay));
  const c = madd(top, ay, -thick / 2);
  cv.push(z ?? cv.depth(c) - 30, path('fd-pad', box(cv, c, ax, ay, az, length, thick, width)));
}

/** A post or strut: a box from a to b, w across. */
export function post(cv: Canvas, a: V3, b: V3, w = 5, cls = 'fd-eq2', z?: number) {
  const ax = norm(sub(b, a));
  const side = Math.abs(ax[1]) > 0.9 ? ([1, 0, 0] as V3) : ([0, 1, 0] as V3);
  const ay = norm(cross(cross(ax, side), ax));
  const az = norm(cross(ax, ay));
  const c = madd(a, sub(b, a), 0.5);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  cv.push(z ?? cv.depth(c) - 30, path(cls, box(cv, c, ax, ay, az, l, w, w)));
}
