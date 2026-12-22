import { ball, box, cable, capsule, disc, line, path, type Canvas } from './draw';
import { cross, dot, madd, norm, sub, type V3 } from './math';

/**
 * Gym equipment the demos share: bars, dumbbells, benches, cable columns.
 * Each piece goes into the canvas with its own depth, so the lifter's near
 * hand can sit in front of a bar and the far one behind it. The canvas gives
 * each piece its finish (steel, iron, padding: draw.ts).
 */

/** The knurling: a crosshatched grip on a bar, from a to b (nothing to see end-on). */
function knurl(cv: Canvas, a: V3, b: V3, r: number, z: number) {
  if (Math.abs(dot(norm(sub(b, a)), cv.cam.D)) > 0.8) return;
  cv.push(z, `<path class="fd-knurl" style="stroke-width:${(2 * r - 0.5).toFixed(1)}" d="${line(cv, a, b)}"/>`);
}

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
  // looking along the bar its plates hide one another: only the nearest shows its rim
  const along = dot(a, cv.cam.D);
  const nearest = Math.abs(along) > 0.8 ? Math.sign(along) * Math.max(...plates.map(([off]) => off)) : null;
  for (const k of [-1, 1]) {
    const end = madd(c, a, k * half);
    const start = madd(c, a, k * (sleeve - 2));
    knurl(cv, madd(c, a, k * 16), madd(c, a, k * Math.min(62, sleeve - 8)), 1.3, z - 0.39);
    cv.push(cv.depth(madd(c, a, k * (sleeve + half) / 2)), path('fd-metal', capsule(cv, start, 2.2, end, 2.2)));
    for (const [off, r, th] of plates) {
      const pc = madd(c, a, k * off);
      cv.push(cv.depth(pc) + 0.1, path(nearest === null || nearest === k * off ? 'fd-plate' : 'fd-plate fd-behind', disc(cv, pc, a, r, th)));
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
  knurl(cv, madd(c, a, -half + 6), madd(c, a, half - 6), 1.6, z - 0.29);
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

/** A cable column: an upright post at (x, z) up to `top`, with its pulley at height y nudged toward `toward`. Returns the pulley. */
export function column(cv: Canvas, x: number, z: number, y: number, toward: V3 = [0, 0, 0], top = 215): V3 {
  // one standing between the viewer and the lifter is see-through
  const near = cv.depth([x, 0, z]) > 30;
  post(cv, [x, 0, z], [x, top, z], 7, near ? 'fd-eq2 fd-see' : 'fd-eq2', cv.depth([x, 0, z]) - 20);
  const pulley = madd([x, y, z], toward, 1);
  cv.push(cv.depth(pulley) - 15, path('fd-eq', ball(cv, pulley, 3.2)));
  return pulley;
}

/** A cable between two points (drawn behind the hands, in front of the column). */
export function cableLine(cv: Canvas, a: V3, b: V3, z?: number) {
  cv.push(z ?? (cv.depth(a) + cv.depth(b)) / 2 - 1, cable(cv, a, b));
}

/** A D-handle (or any short grip) through the hand along axis. */
export function handle(cv: Canvas, h: V3, axis: V3, half = 6) {
  const a = norm(axis);
  cv.push(cv.depth(h) - 0.5, path('fd-metal', capsule(cv, madd(h, a, -half), 1.6, madd(h, a, half), 1.6)));
}

/** A rope attachment: from where the cable clips on to each hand. */
export function rope(cv: Canvas, clip: V3, ends: V3[]) {
  for (const e of ends) cv.push((cv.depth(clip) + cv.depth(e)) / 2 - 0.5, path('fd-rope', capsule(cv, clip, 1.3, e, 1.5)));
}

/** A straight bar between two points (a pulldown or pushdown bar). */
export function rod(cv: Canvas, a: V3, b: V3, r = 1.5, z?: number) {
  cv.push(z ?? (cv.depth(a) + cv.depth(b)) / 2 - 0.5, path('fd-metal', capsule(cv, a, r, b, r)));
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
