import { arms, BODY, sign, type ArmSpec, type Frame, type Leg, type Side, type Trunk } from '@/lib/formDemo/body';
import { ball, capsule, disc, path, type Canvas } from '@/lib/formDemo/draw';
import type { Step } from '@/lib/formDemo/demo';
import { add, madd, mul, neg, rot, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { Z } from './libraryBatch5Guide';

/** What the library's batch 9 demos share: a spine that twists and bends sideways, a few arm positions, pads and a kettlebell. */

/* ---------- the spine ---------- */

const turned = (F: Frame, axis: V3, deg: number): Frame => ({ f: rot(F.f, axis, deg), u: rot(F.u, axis, deg), r: rot(F.r, axis, deg) });
const about = (p: V3, c: V3, axis: V3, deg: number): V3 => add(c, rot(sub(p, c), axis, deg));

/**
 * Bends the spine sideways (`side`, + toward the lifter's right) and twists it
 * (`twist`, + toward the left) with the pelvis still: half in the lower back,
 * half in the upper.
 */
export function bendSpine(t: Trunk, side: number, twist = 0): Trunk {
  let out = t;
  const turn = (c: V3, axis: V3, deg: number, low: boolean) => {
    const pt = (p: V3) => about(p, c, axis, deg);
    out = {
      ...out,
      lumbar: low ? turned(out.lumbar, axis, deg) : out.lumbar,
      waist: low ? pt(out.waist) : out.waist,
      thorax: turned(out.thorax, axis, deg),
      headF: turned(out.headF, axis, deg),
      neck: pt(out.neck),
      neckTop: pt(out.neckTop),
      head: pt(out.head),
      shoulder: { R: pt(out.shoulder.R), L: pt(out.shoulder.L) },
    };
  };
  turn(out.base, out.pelvis.f, side / 2, true);
  turn(out.base, out.lumbar.u, twist / 2, true);
  turn(out.waist, out.lumbar.f, side / 2, false);
  turn(out.waist, out.thorax.u, twist / 2, false);
  return out;
}

/* ---------- arms ---------- */

/** One arm hanging straight down, whatever the trunk does. */
export const hangArm = (t: Trunk, s: Side, back = 0, out = 0.12): ArmSpec =>
  armDirs(t, s, dirAt(-91 - back, out * sign(s)), dirAt(-88 - back, out * 0.6 * sign(s)), { palm: [0, 0, -sign(s)] });

/** Arms folded across the chest. */
export function folded(t: Trunk) {
  const hold = (s: Side): ArmSpec => {
    const k = sign(s);
    const hand = madd(madd(madd(t.waist, t.thorax.u, 17), t.thorax.f, 22.5), t.thorax.r, -8 * k);
    return { hand, elbow: add(neg(t.thorax.u), mul(t.thorax.r, 1.1 * k)), palm: neg(t.thorax.f) };
  };
  return arms(t, hold('R'), hold('L'));
}

/** Straight arms down to a bar at half-width `grip`, held `x` cm along the floor: where the hands end up. */
export function onBar(t: Trunk, s: Side, x: number, grip: number): V3 {
  const S = t.shoulder[s];
  const z = sign(s) * grip;
  const length = BODY.upperArm + BODY.forearmGrip - 0.4;
  return [x, S[1] - Math.sqrt(Math.max(1, length ** 2 - (x - S[0]) ** 2 - (z - S[2]) ** 2)), z];
}

/** The front of the leg, in x, at height y (where a bar slides). */
export function shinLine(L: Leg, y: number, gap = 2.8): number {
  const a = madd(L.hip, L.ant, 8.5);
  const k = madd(L.knee, L.ant, 6);
  const n = madd(L.ankle, [1, 0, 0], 4);
  const [from, to] = y >= k[1] ? [a, k] : [k, n];
  return from[0] + ((to[0] - from[0]) * (y - from[1])) / (to[1] - from[1] || 1) + gap;
}

/* ---------- equipment ---------- */

/** A round pad lying across the lifter (left to right). */
export function roller(cv: Canvas, c: V3, half = 14, r = 5, z = cv.depth(c)) {
  cv.push(z, path('fd-pad', capsule(cv, madd(c, Z, -half), r, madd(c, Z, half), r)));
}

/** A weight plate facing along `axle`. */
export function plate(cv: Canvas, c: V3, axle: V3, r = 15, thick = 4.5, z = cv.depth(c)) {
  cv.push(z, path('fd-plate fd-db', disc(cv, c, axle, r, thick)));
}

/** A kettlebell whose handle is in the hands at `h`, hanging along `down`. */
export function kettlebell(cv: Canvas, h: V3, down: V3) {
  const c = madd(h, down, 15);
  const z = cv.depth(c);
  for (const k of [-1, 1]) {
    const top = madd(h, Z, 6 * k);
    cv.push(z - 0.4, path('fd-metal', capsule(cv, top, 1.6, madd(madd(h, down, 8), Z, 7 * k), 2)));
  }
  cv.push(z - 0.3, path('fd-metal', capsule(cv, madd(h, Z, -6), 1.7, madd(h, Z, 6), 1.7)));
  cv.push(z, path('fd-plate fd-db', ball(cv, c, 9.5)));
}

/** The steps with their own moments in the rep, for a tempo that isn't 3-1-1. */
export const timed = (steps: Step[], at: [number, number, number]): Step[] => steps.map((s, i) => ({ ...s, at: at[i] }));
