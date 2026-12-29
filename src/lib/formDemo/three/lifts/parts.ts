import { Group, type Material } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { add, dot, madd, mix3, mul, norm, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Equipment } from '../lift';
import { heldLine, type Grip } from '../skeleton';

/** What the lifts' definitions share: the angles they measure, where labels go, and equipment that follows the pose. */

export const hands = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
const out = (s: Side, z: number) => (s === 'R' ? z : -z);
export const both = (f: (s: Side) => V3): V3[] => [f('R'), f('L')];
export const lowBack = (P: Pose): V3 => madd(madd(P.base, P.lumbar.u, 8), P.lumbar.f, -4);

/* ---------- joint angles: the joint between two points, and where its label goes ---------- */

export const elbow = (P: Pose, s: Side): [V3, V3, V3] => [P.arms[s].s, P.arms[s].e, P.arms[s].h];
export const knee = (P: Pose, s: Side): [V3, V3, V3] => [P.legs[s].hip, P.legs[s].knee, P.legs[s].ankle];
/** the hip's own angle: between the trunk and the thigh, seen square to the pelvis (which may be turned) */
export const hip = (P: Pose, s: Side): [V3, V3, V3] => {
  const h = P.legs[s].hip;
  const { r } = P.pelvis;
  return [madd(P.neck, r, dot(sub(h, P.neck), r)), h, P.legs[s].knee];
};
export const elbowTag = (P: Pose, s: Side): V3 => add(P.arms[s].e, mul(norm(sub(P.arms[s].e, mix3(P.arms[s].s, P.arms[s].h, 0.5))), 9));
export const kneeTag = (P: Pose, s: Side): V3 => add(madd(P.legs[s].knee, P.legs[s].ant, 11), [0, 0, out(s, 3)]);
export const hipTag = (P: Pose, s: Side): V3 => add(madd(P.legs[s].hip, P.pelvis.f, -19), [0, 0, out(s, 4)]);

/* ---------- weights that follow the pose ---------- */

type Plates = { half: number; sleeve: number; plates: [number, number, number][] };
/** where a bar's middle is, and which way it lies when that isn't straight across */
type Lies = { at?: (P: Pose) => V3; along?: (P: Pose) => V3 };
/** A barbell: through both hands, or wherever `at` says (across the hips, in the crook of the elbows, one end on the floor). */
export const bar = (o: Plates, { at = hands, along }: Lies = {}) => {
  const move = (b: Group) => (P: Pose) => (along ? lay(b, at(P), along(P)) : void b.position.set(...at(P)));
  return {
    build: (kit: Kit, set: Group): Equipment => {
      const b = kit.barbell(o);
      set.add(b);
      return { update: move(b) };
    },
    ghost: (kit: Kit, set: Group, glass: Material) => {
      const b = kit.barbell({ ...o, ghost: glass });
      set.add(b);
      return { group: b, update: move(b) };
    },
  };
};

/**
 * One thing in each hand (dumbbells, handles, a rope's ends), lying along the
 * line that hand closes round, so it turns when the hand does. `up` is where
 * its other side faces: a handle's strap toward the cable it hangs from.
 */
export const inHands = (make: (kit: Kit, ghost?: Material) => Group, o: { sides?: readonly Side[]; grip?: Grip; up?: (P: Pose, s: Side) => V3 } = {}) => {
  const sides = o.sides ?? SIDES;
  const move = (held: Group[]) => (P: Pose) => sides.forEach((s, i) => lay(held[i], P.arms[s].h, heldLine(P, s, o.grip ?? {}), o.up?.(P, s)));
  return {
    build: (kit: Kit, set: Group): Equipment => {
      const held = sides.map(() => make(kit));
      set.add(...held);
      return { update: move(held) };
    },
    ghost: (kit: Kit, set: Group, glass: Material) => {
      const group = new Group();
      const held = sides.map(() => make(kit, glass));
      group.add(...held);
      set.add(group);
      return { group, update: move(held) };
    },
  };
};

/** Where a rope's two strands clip on: `far` cm up the cable from between the hands. */
export const clip = (P: Pose, pulley: V3, far = 14): V3 => madd(hands(P), norm(sub(pulley, hands(P))), far);

/** a loaded bar's ends, at the heights it travels between */
export const plates = (x: number, ...ys: number[]): V3[] =>
  ys.flatMap((y) =>
    [-82, 82].flatMap((z): V3[] => [
      [x, y + 23, z],
      [x, y - 23, z],
      [x - 23, y, z],
      [x + 23, y, z],
    ]),
  );
