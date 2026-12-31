import { footAngles, leg, sign, trunk, type Leg, type Pose, type Side, type Sides, type Trunk } from '@/lib/formDemo/body';
import { box, floor, path, type Canvas } from '@/lib/formDemo/draw';
import type { Tempo } from '@/lib/formDemo/demo';
import { barbell, post } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix3, type V3 } from '@/lib/formDemo/math';

/**
 * What the library's batch 4 demos share (Phase 2: chest, back, shoulders and
 * traps): the lifter on a bench at any angle, the bench itself, the Smith
 * machine, and the readings they show.
 */

export const Z: V3 = [0, 0, 1];
export const UP: V3 = [0, 1, 0];

/** A press or a pull with a short stop in the stretch. */
export const TOUCH: Tempo = [
  ['ecc', 3],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 0.35],
];
/** A fly, a raise or a row held for a moment at the top. */
export const SQUEEZE: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.6],
];

export const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
export const torsoAngle = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;
export const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
export const midShoulders = (t: Trunk): V3 => mix3(t.shoulder.R, t.shoulder.L, 0.5);
/** A point on the front of the ribs, `up` cm from the waist toward the neck. */
export const onChest = (t: Trunk, up: number, out = 22): V3 => madd(madd(t.waist, t.thorax.u, up), t.thorax.f, out);
/** How far below a shoulder (or above it) a hand `dx` and `dz` away sits with the arm `len` long. */
export const drop = (len: number, dx: number, dz: number) => Math.sqrt(Math.max(1, len * len - dx * dx - dz * dz));

/* ---------- on a bench ---------- */

/** Lying back on a bench tipped `incline`° up from flat (negative: head down), head toward −x. */
export function lying(incline: number, hip: V3, extra: { thoracic?: number; protract?: number; lumbar?: number } = {}): Trunk {
  return trunk({
    hip,
    lean: -(90 - incline),
    lumbar: extra.lumbar ?? 0,
    thoracic: extra.thoracic ?? 0,
    protract: extra.protract ?? -2.5,
    nod: incline > 0 ? 10 : 4,
  });
}

/** Feet flat on the floor, one each side of the bench. */
export function benchLegs(t: Trunk, hip: V3): Sides<Leg> {
  const foot = (s: Side) => leg(t, s, { foot: [hip[0] + 46, 0, sign(s) * 30], ...footAngles(s, 0, 16), knee: [0.4, 1, 0.3 * sign(s)] });
  return { R: foot('R'), L: foot('L') };
}

/** A flat bench with its top under a lifter whose hips are at y = 53 (and x = `at`). */
export function flatBench(cv: Canvas, at = 0) {
  cv.push(-99, floor(cv, [0, 0, 0], 95));
  cv.push(-35, path('fd-pad', box(cv, [at - 18, 42, 0], [1, 0, 0], [0, 1, 0], Z, 112, 6.5, 28)));
  for (const x of [at - 60, at + 26]) post(cv, [x, 0, 0], [x, 39, 0], 6);
}

/** An incline bench under a lifter whose hips are at `hip`: the back pad, the seat and its legs (`at`: all of it moved along the floor). */
export function inclineBench(cv: Canvas, incline: number, hip: V3, at = 0) {
  cv.push(-99, floor(cv, [0, 0, 0], 90));
  const pel = trunk({ hip, lean: -(90 - incline) }).pelvis;
  cv.push(-35, path('fd-pad', box(cv, madd(madd(hip, pel.u, 34), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 74, 28)));
  cv.push(-34, path('fd-pad', box(cv, [at + 8, hip[1] - 10, 0], [1, 0, 0], [0, 1, 0], Z, 34, 6.5, 30)));
  post(cv, [at + 4, 0, 0], [at + 4, hip[1] - 13, 0], 6);
  post(cv, [at - 30, 0, 0], madd(madd(hip, pel.u, 30), pel.f, -16), 5);
}

/** An upright bench: the seat, and a back pad leaning back `lean`° (`at`: all of it moved along the floor). */
export function uprightBench(cv: Canvas, hip: V3, lean: number, at = 0) {
  const pel = trunk({ hip, lean: -lean }).pelvis;
  cv.push(-40, path('fd-pad', box(cv, [at + 6, hip[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 32)));
  cv.push(-41, path('fd-pad', box(cv, madd(madd(hip, pel.u, 28), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 62, 28)));
  post(cv, [at + 2, 0, 0], [at + 2, hip[1] - 12, 0], 6);
  post(cv, [at - 28, 0, 0], madd(madd(hip, pel.u, 14), pel.f, -16), 5);
}

/* ---------- the Smith machine ---------- */

const RAIL = 60;

/** A Smith machine whose bar is at `bar`: two upright rails, the bar's sliders, the plates outside them, and the safety stops. */
export function smith(cv: Canvas, bar: V3, opts: { stops?: number; top?: number; r?: number } = {}) {
  const top = opts.top ?? 200;
  for (const k of [-1, 1]) {
    post(cv, [bar[0], 0, k * RAIL], [bar[0], top, k * RAIL], 4.5, 'fd-eq2', -80);
    if (opts.stops !== undefined) cv.push(-78, path('fd-eq', box(cv, [bar[0], opts.stops, k * RAIL], [1, 0, 0], [0, 1, 0], Z, 12, 4, 8)));
    cv.push(-77, path('fd-eq', box(cv, [bar[0], bar[1], k * RAIL], [1, 0, 0], [0, 1, 0], Z, 8, 11, 8)));
  }
  post(cv, [bar[0], top, -RAIL - 4], [bar[0], top, RAIL + 4], 5, 'fd-eq2', -81);
  barbell(cv, bar, Z, { half: 92, sleeve: 66, plates: [[73, opts.r ?? 20, 4.6]] });
}
