import { Group } from 'three';
import { arm as armTo, SIDES, sign, type Arm, type Pose, type Side } from '../../body';
import { across, add, clamp, cross, DEG, neg, norm, rot, sub, type V3 } from '../../math';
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
    grip: { bar: line, ...(sides.length < 2 && { open: { [sides[0] === 'R' ? 'L' : 'R']: 'loose' } }) } as Lift3D['grip'],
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

/** An arm turned about its shoulder, bent as it is. */
function swung(A: Arm, axis: V3, deg: number): Arm {
  const dir = (v: V3) => rot(v, axis, deg);
  const pt = (p: V3) => add(A.s, dir(sub(p, A.s)));
  return { ...A, e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) };
}
/** from the shoulder to the middle of the fist, down an arm that hangs, cm */
const HANGS = 61.5;
/**
 * Swings the arms out from the shoulders until a hand hanging straight down
 * the line of its upper arm would be `z` cm from the middle: the 3D thighs are
 * thicker than the flat drawing's, and a dumbbell beside them has to pass. An
 * arm already farther out stays as it is.
 */
export function aside(P: Pose, z: number, sides: readonly Side[] = SIDES): Pose {
  const arms = { ...P.arms };
  for (const s of sides) {
    const A = P.arms[s];
    const k = sign(s);
    const [, down, out] = sub(A.e, A.s);
    const deg = Math.asin(clamp((z - k * A.s[2]) / HANGS, -1, 1)) / DEG - Math.atan2(k * out, -down) / DEG;
    if (deg > 0) arms[s] = swung(A, [1, 0, 0], -k * deg);
  }
  return { ...P, arms };
}
/** Swings each arm forward from its shoulder, degrees: a dumbbell lying across has to hang in front of the thighs. */
export const forward = (P: Pose, deg: (s: Side) => number): Pose => ({ ...P, arms: { R: swung(P.arms.R, [0, 0, 1], deg('R')), L: swung(P.arms.L, [0, 0, 1], deg('L')) } });

/** One dumbbell in the right hand, the left round an upright post. */
export function byPost(one: ReturnType<typeof dumbbells>, at: V3, elbow: V3) {
  const bar = one.grip.bar as (P: Pose, s: Side) => V3;
  return {
    ...one,
    grip: { bar: (P: Pose, s: Side): V3 => (s === 'L' ? [0, 1, 0] : bar(P, s)) } as Lift3D['grip'],
    palms(P: Pose): Pose {
      const left = armTo(P, 'L', { hand: at, elbow });
      // (its thumb up the post)
      const L = { ...left, palm: norm(cross(back({ ...P, arms: { ...P.arms, L: left } }, 'L'), [0, -1, 0])) };
      return one.palms({ ...P, arms: { ...P.arms, L } });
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
