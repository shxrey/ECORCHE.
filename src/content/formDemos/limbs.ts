import { BODY, type ArmSpec, type LegSpec, type Side, type Trunk } from '@/lib/formDemo/body';
import { madd, neg, norm, rot, type V3 } from '@/lib/formDemo/math';

/**
 * Limbs placed by their bones' directions instead of by where the hand or
 * foot should land: the library's demos (Phase 2) use these, so every pose
 * is one the arm or leg can reach exactly.
 */

/** An arm whose upper arm points along `ua` and forearm (to the middle of the fist) along `fa`. */
export function armDirs(t: Trunk, s: Side, ua: V3, fa: V3, extra: Partial<ArmSpec> = {}): ArmSpec {
  const u = norm(ua);
  const elbow = madd(t.shoulder[s], u, BODY.upperArm);
  return { hand: madd(elbow, norm(fa), BODY.forearmGrip), elbow: u, ...extra };
}

/** Where `armDirs` puts the hand. */
export const handOf = (t: Trunk, s: Side, ua: V3, fa: V3): V3 => armDirs(t, s, ua, fa).hand;

/** The foot square to the shin in the side view's plane (heel to toe, and the sole's up). */
export const footFrom = (shin: V3): { dir: V3; up: V3 } => ({ dir: rot(norm(shin), [0, 0, 1], 90), up: neg(norm(shin)) });

/** A leg whose thigh points along `thigh` and shin along `shin`; the foot square to the shin unless given. */
export function legDirs(t: Trunk, s: Side, thigh: V3, shin: V3, foot?: { dir: V3; up: V3 }): LegSpec {
  const th = norm(thigh);
  const knee = madd(t.hipJoint[s], th, BODY.thigh);
  return { ankle: madd(knee, norm(shin), BODY.shin), knee: th, ...(foot ?? footFrom(shin)) };
}

/** A direction in the side view's plane, `deg` degrees from straight ahead (+x) toward up (+y), leaning `out` toward z. */
export const dirAt = (deg: number, out = 0): V3 => {
  const a = (deg * Math.PI) / 180;
  return norm([Math.cos(a), Math.sin(a), out]);
};

/** A blend of two directions, normalised. */
export const toward = (a: V3, b: V3, q: number): V3 => norm([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]);
