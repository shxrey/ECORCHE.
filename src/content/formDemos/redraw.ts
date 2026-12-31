import { arm, leg, SIDES, sign, trunk, type Arm, type ArmSpec, type LegSpec, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import type { Canvas } from '@/lib/formDemo/draw';
import { cableLine, rope } from '@/lib/formDemo/kit';
import { across, add, angleAt, dist, madd, mix3, norm, rot, solve, sub, type V3 } from '@/lib/formDemo/math';

/**
 * Small corrections to a pose for the flat drawings (Demo.drawn): a hand, a
 * foot or the whole lifter moved, the rest of the body following. The 3D
 * demos make their own corrections to the same movement, so theirs stay as
 * they were checked.
 */

/** Which way the elbow points, from the line between shoulder and hand. */
export const elbowPole = (A: Arm): V3 => across(sub(A.e, A.s), norm(sub(A.h, A.s)));
/** Which way the knee points, from the line between hip and ankle. */
const kneePole = (P: Pose, s: Side): V3 => {
  const L = P.legs[s];
  return across(sub(L.knee, L.hip), norm(sub(L.ankle, L.hip)));
};

/** The arm as it is, to reach somewhere else: the elbow pointing and the wrist bent as they were. */
const like = (A: Arm): Omit<ArmSpec, 'hand'> => ({
  elbow: elbowPole(A),
  palm: A.palm,
  ...(angleAt(A.e, A.w, A.h) < 179 && { handDir: sub(A.h, A.w) }),
});

/** One arm placed again. */
export const rearm = (P: Pose, s: Side, spec: ArmSpec): Pose => ({ ...P, arms: { ...P.arms, [s]: arm(P, s, spec) } });

/** The hands moved (forward, up, and out to each side), the elbows still pointing where they did. */
export function handsBy(P: Pose, by: V3, sides: readonly Side[] = SIDES): Pose {
  let Q = P;
  for (const s of sides) {
    const A = P.arms[s];
    Q = rearm(Q, s, { hand: add(A.h, [by[0], by[1], sign(s) * by[2]]), ...like(A) });
  }
  return Q;
}

/** One leg placed again, its knee still pointing where it did. */
export const releg = (P: Pose, s: Side, spec: LegSpec): Pose => ({ ...P, legs: { ...P.legs, [s]: leg(P, s, { knee: kneePole(P, s), ...spec }) } });

/** An arm turned about its shoulder by `deg`, bent as it is. */
export function swingArm(P: Pose, s: Side, axis: V3, deg: number): Pose {
  const A = P.arms[s];
  const dir = (v: V3) => rot(v, axis, deg);
  const pt = (p: V3) => add(A.s, dir(sub(p, A.s)));
  return { ...P, arms: { ...P.arms, [s]: { ...A, e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) } } };
}

/** A foot turned about its ankle by `deg` (+ the toes up), the leg as it was. */
export function toesUp(P: Pose, s: Side, deg: number): Pose {
  const L = P.legs[s];
  const turn = (v: V3) => rot(v, P.pelvis.r, deg);
  const at = (p: V3) => add(L.ankle, turn(sub(p, L.ankle)));
  return { ...P, legs: { ...P.legs, [s]: { ...L, dir: turn(L.dir), up: turn(L.up), heel: at(L.heel), ball: at(L.ball), toe: at(L.toe) } } };
}

/** Up on the balls of the feet: the toes bend where they would go through the floor, and lie flat on it. */
export function toesFlat(P: Pose): Pose {
  const flat = (s: Side) => {
    const L = P.legs[s];
    if (L.toe[1] >= 0) return L;
    const [dx, , dz] = norm([L.dir[0], 0, L.dir[2]]);
    const ahead = Math.sqrt(Math.max(0, 6.5 * 6.5 - L.ball[1] * L.ball[1]));
    return { ...L, toe: [L.ball[0] + dx * ahead, 0, L.ball[2] + dz * ahead] as V3 };
  };
  return { ...P, legs: { R: flat('R'), L: flat('L') } };
}

/** The lifter carried along whole (`by`), the feet staying where they are unless they come too. */
export function carried(P: Pose, by: V3, feet = false): Pose {
  const pt = (p: V3) => add(p, by);
  const both = <T,>(f: (s: Side) => T) => ({ R: f('R'), L: f('L') });
  const Q: Pose = {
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
  };
  return {
    ...Q,
    legs: both((s) => {
      const L = P.legs[s];
      if (feet) return { ...L, hip: pt(L.hip), knee: pt(L.knee), ankle: pt(L.ankle), heel: pt(L.heel), ball: pt(L.ball), toe: pt(L.toe) };
      return leg(Q, s, { ankle: L.ankle, dir: L.dir, up: L.up, knee: kneePole(P, s) });
    }),
  };
}

/** On a Smith machine the rails can't move: the lifter does, until the bar is where the right form has it. */
export function onRails(P: Pose, right: Pose): Pose {
  return carried(P, [midHands(right)[0] - midHands(P)[0], 0, 0], true);
}

/** The arms on a new trunk, bent and pointing as they were. */
function onTrunk(P: Pose, t: Trunk): Pose {
  const Q: Pose = { ...P, ...t };
  const both = <T,>(f: (s: Side) => T) => ({ R: f('R'), L: f('L') });
  return {
    ...Q,
    arms: both((s) => {
      const A = P.arms[s];
      const by = sub(t.shoulder[s], A.s);
      return { ...A, s: add(A.s, by), e: add(A.e, by), w: add(A.w, by), h: add(A.h, by) };
    }),
  };
}

/**
 * "Leaning back" on an upright bench: the shoulders stay against the pad
 * (leaning back `sits`°) and the lower back arches off it, the chest turned
 * up `chest`° from upright.
 */
export function archedOnPad(P: Pose, sits: number, chest: number): Pose {
  const flat = trunk({ hip: P.hip, lean: -sits });
  const arched = (lean: number) => trunk({ hip: P.hip, lean, lumbar: -(chest + lean), nod: chest - sits });
  return onTrunk(P, arched(solve((lean) => arched(lean).neck[0] - flat.neck[0], -20, 40)));
}

/** The forearms folded across the chest, one lying over the other: the right one on top, `off` cm further out. */
export function foldedOver(P: Pose, off = 4): Pose {
  let Q = P;
  for (const s of SIDES) {
    const A = P.arms[s];
    const k = sign(s);
    const hand = madd(madd(A.h, P.thorax.f, k * off * 0.5), P.thorax.u, k * off);
    Q = rearm(Q, s, { hand, ...like(A) });
  }
  return Q;
}

/** Half-way between the hands. */
const midHands = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

/**
 * The hands `z` cm out from the middle, each arm as long as it was. `least`:
 * only the ones closer in than that. `flare`: the elbows turned that much
 * further out to the sides.
 */
export function apart(P: Pose, z: number, { sides = SIDES, least = false, flare = 0 }: { sides?: readonly Side[]; least?: boolean; flare?: number } = {}): Pose {
  let Q = P;
  for (const s of sides) {
    const A = P.arms[s];
    if (least && sign(s) * A.h[2] >= z) continue;
    const [dx, dy, dz] = sub(A.h, A.s);
    const out = z * sign(s) - A.s[2];
    const k = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - out * out) / (dx * dx + dy * dy));
    const elbow = flare ? { elbow: madd(norm(elbowPole(A)), P.thorax.r, sign(s) * flare) } : undefined;
    Q = rearm(Q, s, { hand: add(A.s, [dx * k, dy * k, out]), ...like(A), ...elbow });
  }
  return Q;
}

/** A cable from its pulley to a rope in both hands. Each strand is always `strand` cm long, however far apart the hands are. */
export function cableRope(cv: Canvas, P: Pose, pulley: V3, strand: number): void {
  const mid = midHands(P);
  const half = Math.min(strand - 3, dist(P.arms.R.h, P.arms.L.h) / 2);
  const clip = madd(mid, norm(sub(pulley, mid)), Math.sqrt(strand * strand - half * half));
  cableLine(cv, pulley, clip, cv.depth(clip) - 2);
  rope(cv, clip, [P.arms.R.h, P.arms.L.h]);
}

/** Each hand on a lever that turns about `hub` (seen from the side) and keeps one length, `z` cm out. */
export function onLever(P: Pose, hub: V3, long: (h: V3) => number, z: (h: V3) => number, sides: readonly Side[] = SIDES): Pose {
  let Q = P;
  for (const s of sides) {
    const A = P.arms[s];
    const [dx, dy] = norm([A.h[0] - hub[0], A.h[1] - hub[1], 0]);
    Q = rearm(Q, s, { hand: [hub[0] + dx * long(A.h), hub[1] + dy * long(A.h), sign(s) * z(A.h)], ...like(A) });
  }
  return Q;
}
