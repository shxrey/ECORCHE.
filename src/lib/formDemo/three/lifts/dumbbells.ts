import { Group } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { across, cross, neg, norm, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { fistLine } from '../skeleton';
import { both, elbow, elbowTag, inHands } from './parts';

/** A dumbbell in each working hand, and what most lifts with them mark. */

interface Held {
  /**
   * Which way the right thumb points along the handle (the left's is its
   * mirror image); the wrist stays straight whatever it says. Left out, the
   * palms face as the demo's do.
   */
  thumb?: (P: Pose, s: Side) => V3;
  /** the hands that hold one */
  sides?: readonly Side[];
  /** half its length, and its heads' radius, cm */
  half?: number;
  r?: number;
  /** what the lifter lies, sits or leans on */
  on?: (kit: Kit, g: Group, start: Pose) => void;
}

/** What the lifter is on, in place before the first frame, then what moves. */
export const on =
  (make: NonNullable<Held['on']>, moving: Lift3D['build']): Lift3D['build'] =>
  (kit, set, start) => {
    const g = new Group();
    make(kit, g, start);
    set.add(g);
    kit.weld(g, false);
    return moving(kit, set, start);
  };

const back = (P: Pose, s: Side): V3 => norm(sub(P.arms[s].w, P.arms[s].h));

/** The grip, the palms that go with it (a flat drawing doesn't have to say which way one faces), and the equipment. */
export function dumbbells({ thumb, sides = SIDES, half = 13, r = 6.8, on: under }: Held = {}) {
  const line = (P: Pose, s: Side): V3 => {
    if (!thumb) return fistLine(P, s);
    const [x, y, z] = thumb(P, s);
    return norm(across([x, y, s === 'R' ? z : -z], back(P, s)));
  };
  const held = inHands((kit, ghost) => kit.dumbbell({ half, r, ghost }), { sides, grip: { bar: line } });
  return {
    grip: { bar: line, ...(sides.length < 2 && { open: { L: 'loose' } }) } as Lift3D['grip'],
    build: under ? on(under, held.build) : held.build,
    ghost: held.ghost,
    palms(P: Pose): Pose {
      if (!thumb) return P;
      const arms = { ...P.arms };
      for (const s of sides) arms[s] = { ...P.arms[s], palm: norm(cross(back(P, s), s === 'R' ? line(P, s) : neg(line(P, s)))) };
      return { ...P, arms };
    },
  };
}

/* ---------- which way the thumbs point ---------- */

/** Palms up in a curl (the thumbs out), and palms away in a press or facing back in a row (the thumbs in). */
export const OUT = (): V3 => [0, 0, 1];
export const IN = (): V3 => [0, 0, -1];
/** Palms facing each other, arms hanging. */
export const AHEAD = (): V3 => [1, 0, 0];

/* ---------- what they mark ---------- */

export const SIDE = { yaw: 8, pitch: 5 };
export const FRONT = { yaw: 84, pitch: 6 };
export const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
type Fault = Lift3D['faults'][string];
export const eachElbow = { at: (P) => both((s) => P.arms[s].e), r: 8 } satisfies Fault;
export const eachHand = { at: (P) => both((s) => P.arms[s].h), r: 8 } satisfies Fault;
/** Room in the picture for the dumbbells, where they're farthest out: the right one's place, and how far its ends stick out. */
export const room = ([x, y, z]: V3, by = 15): V3[] => [-1, 1].flatMap((k): V3[] => [
  [x, y, k * (z + by)],
  [x - 9, y, k * z],
]);
/** the near hand's path */
export const travel = (P: Pose, s: Side): V3 => P.arms[s].h;
