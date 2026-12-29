import { Group, type Material, type Object3D } from 'three';
import { arm as armTo, SIDES, type Arm, type Pose, type Side } from '../../body';
import { across, add, clamp, cross, DEG, dist, dot, madd, mul, neg, norm, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { column, eye, leaves, pull, rubberOr, standing, steelOr, type Column } from './cables';
import { hands } from './parts';

/** A rope on a cable column, one end in each hand: it stays as long as it is, and the hands stay on it. */

/** From the middle of a fist along its strand to the clip, cm: the same in every lift, so no rope is longer than another. */
export const STRAND = 31;
/** How far a wrist gives to line its fist up with the strand, degrees. */
const GIVE = 35;

interface Rope {
  column: Column;
  /** which side of the fists the strands come in at; the knob is on the other */
  enters: 'thumb' | 'little finger';
  /** what the lifter sits on or holds */
  on?: (kit: Kit, g: Group, start: Pose) => void;
}

/** Where a rope's two strands meet, on the line the cable pulls along. */
export function ropeClip(c: Column, P: Pose): V3 {
  const h = hands(P);
  const half = Math.min(STRAND - 4, dist(P.arms.R.h, P.arms.L.h) / 2);
  return madd(h, pull(c, h), Math.sqrt(STRAND * STRAND - half * half));
}

/** The line from a fist along its strand: square to the hand, tipped toward the clip as far as the wrist gives. */
const strandLine = ({ column: c, enters }: Rope, P: Pose, s: Side): V3 => {
  const A = P.arms[s];
  const along = norm(sub(A.h, A.w));
  const thumb = mul(norm(cross(A.palm, neg(along))), s === 'R' ? 1 : -1);
  const out = enters === 'thumb' ? thumb : neg(thumb);
  const to = sub(ropeClip(c, P), A.h);
  const tip = clamp(Math.atan2(dot(to, along), dot(to, out)) / DEG, -GIVE, GIVE) * DEG;
  return add(mul(out, Math.cos(tip)), mul(along, Math.sin(tip)));
};

/** A strand's bend from the fist to the clip, as points along it. */
function strand(from: V3, line: V3, clip: V3, down: V3): V3[] {
  const a = madd(from, line, 5);
  const far = dist(a, clip) / 3;
  const [b, c] = [madd(a, line, far), madd(clip, down, far)];
  return Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    const [u, v, w] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t)];
    return add(add(mul(a, u), mul(b, v)), add(mul(c, w), mul(clip, t ** 3)));
  });
}

/** A rope on a column's cable: the grip and equipment of a whole lift. */
export function onRope(rope: Rope) {
  const { column: spec, on } = rope;
  const parts = (kit: Kit, set: Object3D, glass?: Material) => {
    const ends = SIDES.map(() => kit.ropeEnd(glass));
    // the ferrule both strands run into, and the ring the cable clips on to
    const top = new Group();
    kit.rod([0, -2.4, 0], [0, 1.6, 0], 1.9, steelOr(kit, glass), top, 16);
    eye(kit, top, 4.4, glass);
    kit.weld(top);
    set.add(...ends, top);
    const strands = kit.strands(set, 2, 1.25, rubberOr(kit, glass));
    return (P: Pose) => {
      const c = ropeClip(spec, P);
      const to = pull(spec, hands(P));
      const lines = SIDES.map((s) => strandLine(rope, P, s));
      SIDES.forEach((s, i) => lay(ends[i], P.arms[s].h, lines[i]));
      strands(SIDES.map((s, i) => strand(P.arms[s].h, lines[i], c, neg(to))));
      lay(top, c, [0, 0, 1], to);
    };
  };
  return {
    grip: { bar: (P: Pose, s: Side) => strandLine(rope, P, s) },
    build(kit, set, start) {
      const g = new Group();
      on?.(kit, g, start);
      const raise = column(kit, g, spec);
      set.add(g);
      kit.weld(g, false);
      const place = parts(kit, set);
      const run = kit.cableLine(set);
      const long = (P: Pose) => dist(ropeClip(spec, P), leaves(spec, ropeClip(spec, P)));
      const rest = long(start);
      return {
        update(P) {
          place(P);
          const c = ropeClip(spec, P);
          run(madd(c, pull(spec, hands(P)), 3.6), leaves(spec, c));
          raise(Math.max(0, long(P) - rest));
        },
      };
    },
    ghost(kit, set, glass) {
      const group = new Group();
      set.add(group);
      return { group, update: parts(kit, group, glass) };
    },
    solid: standing(spec),
  } satisfies Partial<Lift3D>;
}

/** Both hands taken somewhere else, the elbows still pointing where they did. */
export function handsTo(P: Pose, at: (A: Arm, way: 1 | -1) => V3): Pose {
  const to = (s: Side) => {
    const A = P.arms[s];
    const hand = at(A, s === 'R' ? 1 : -1);
    return armTo(P, s, { hand, elbow: norm(across(sub(A.e, A.s), norm(sub(hand, A.s)))), palm: A.palm });
  };
  return { ...P, arms: { R: to('R'), L: to('L') } };
}

/** Both hands moved in or out to `z` cm from the middle, the elbows bent as much as before. */
export const apart = (P: Pose, z: number): Pose =>
  handsTo(P, (A, way) => {
    const [dx, dy, dz] = sub(A.h, A.s);
    const out = z * way - A.s[2];
    const k = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - out * out) / (dx * dx + dy * dy));
    return add(A.s, [dx * k, dy * k, out]);
  });
