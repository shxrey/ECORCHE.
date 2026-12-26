import type { Trunk } from '@/lib/formDemo/body';
import { box, capsule, disc, path, type Canvas } from '@/lib/formDemo/draw';
import type { Step } from '@/lib/formDemo/demo';
import { madd, norm, type V3 } from '@/lib/formDemo/math';
import { X, Y, Z } from './libraryBatch5Guide';

/** What the library's batch 8 demos share: pads, plates and platforms. */

/** A round pad lying across the lifter (left to right). */
export function roller(cv: Canvas, c: V3, half = 14, r = 5, z = cv.depth(c)) {
  cv.push(z, path('fd-pad', capsule(cv, madd(c, Z, -half), r, madd(c, Z, half), r)));
}

/** A weight plate on an axle that runs left to right. */
export function weight(cv: Canvas, c: V3, r = 17, thick = 4.6) {
  cv.push(cv.depth(c), path('fd-plate', disc(cv, c, Z, r, thick)));
}

/** A solid block: the middle of its top at `top`, its length along `along`, its top facing `up`. */
export function block(cv: Canvas, top: V3, size: [length: number, thick: number, width: number], along: V3 = X, up: V3 = Y, z?: number) {
  const c = madd(top, norm(up), -size[1] / 2);
  cv.push(z ?? cv.depth(c) - 40, path('fd-eq', box(cv, c, norm(along), norm(up), Z, size[0], size[1], size[2])));
}

/** Pads resting on both shoulders, moving with the trunk. */
export function shoulderPads(cv: Canvas, t: Trunk) {
  for (const s of ['R', 'L'] as const) {
    const top = madd(madd(t.shoulder[s], t.thorax.u, 8), t.thorax.r, s === 'R' ? -2 : 2);
    cv.push(cv.depth(top) + 1, path('fd-pad', box(cv, top, t.thorax.f, t.thorax.u, t.thorax.r, 17, 6, 11)));
  }
}

/** Where a bar sits across the upper back. */
export const onBack = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.f, -8.5), t.thorax.u, -3);

/** The steps with their own moments in the rep, for a tempo that isn't 3-1-1. */
export const timed = (steps: Step[], at: [number, number, number]): Step[] => steps.map((s, i) => ({ ...s, at: at[i] }));
