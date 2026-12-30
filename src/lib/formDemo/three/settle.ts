import { arm as armTo, BODY, SIDES, swingPose, type Arm, type Leg, type Pose, type Side } from '../body';
import type { Demo } from '../demo';
import { add, across, angleAt, angleBetween, cross, dist, dot, madd, mix3, mul, neg, norm, rot, sstep, sub, type V3 } from '../math';
import type { Lift3D } from './lift';

/**
 * Small corrections to a demo's pose that only show in the round. The flat
 * drawing is right from where it's drawn; turned about, a foot can be on
 * upside down, or a hand "on the floor" be a fist standing on it. The
 * movement and its angles stay the demo's own.
 */

/** The farthest a foot points, degrees past square to the shin. */
const POINT = 58;
/** How far an arm's hint may stray from its bend before the arm goes by the bend, degrees. */
const SPIN = 95;

/** The knee's hinge line and the shin's front, whichever way the leg is turned. */
function shinOf(L: Leg) {
  const down = norm(sub(L.ankle, L.knee));
  const hinge = norm(across(cross(L.ant, norm(sub(L.hip, L.knee))), down));
  return { down, hinge, front: norm(cross(neg(down), hinge)) };
}

/**
 * A foot whose sole faces the shin's front is on upside down: turns it the
 * right way up, pointed as far as a foot goes.
 */
function foot(L: Leg): Leg {
  const { down, hinge, front } = shinOf(L);
  if (dot(cross(L.dir, L.up), hinge) >= 0) return L;
  const most = (POINT * Math.PI) / 180;
  const pointed = Math.min(most, Math.atan2(dot(L.dir, down), dot(L.dir, front)));
  const dir = norm(madd(mul(front, Math.cos(pointed)), down, Math.sin(pointed)));
  const up = norm(cross(hinge, dir));
  const heel = madd(madd(L.ankle, dir, -5.5), up, -6.5);
  const ball = madd(madd(L.ankle, dir, BODY.ballAhead), up, -BODY.ankleUp);
  return { ...L, dir, up, heel, ball, toe: madd(madd(ball, dir, 6.5), up, 0.6) };
}

const upperOf = (A: Arm): V3 => norm(sub(A.e, A.s));
/** How far the elbow sticks out from the line between shoulder and wrist: which way, and how many cm. */
const bendOf = (A: Arm): V3 => across(sub(A.e, A.s), norm(sub(A.w, A.s)));
/** Which way the biceps face, going by the elbow's own bend. */
const crease = (A: Arm): V3 => norm(across(neg(bendOf(A)), upperOf(A)));

/** A direction taken along as a bone swings from a to b, without rolling it. */
export function carried(v: V3, a: V3, b: V3): V3 {
  const k = cross(a, b);
  return Math.hypot(...k) < 1e-6 ? v : rot(v, norm(k), angleBetween(a, b));
}

/** Which way the kneecap faces, going by the foot. */
const kneecap = (L: Leg): V3 => norm(across(cross(norm(sub(L.hip, L.knee)), cross(L.dir, L.up)), norm(sub(L.knee, L.hip))));
const nearlyStraight = (L: Leg) => sstep(148, 166, angleAt(L.hip, L.knee, L.ankle));
const soleUp = (L: Leg) => dot(cross(L.dir, L.up), shinOf(L).hinge) < 0;

/**
 * What a demo's poses need to be seen from every side; most need nothing.
 *
 * A pose rolls a nearly straight arm or leg by a hint of which way it faces.
 * Where the hint and the joint's own bend disagree, the limb would spin
 * half-way round as it straightens. A lift that does that anywhere in its rep
 * or its mistakes goes by the bend (an arm) or the foot (a leg) throughout;
 * `bend` asks for it where the hint only wavers.
 */
export function settler(demo: Demo, bend = false): (P: Pose) => Pose {
  /** each arm that goes by its bend, at its most bent (a straight arm has no bend to go by) */
  const most: Partial<Record<Side, Arm>> = {};
  const go = { R: bend, L: bend };
  const slipped = { R: false, L: false };
  const upsideDown = { R: false, L: false };
  for (const mode of ['right', ...demo.mistakes.map((m) => m.id)])
    for (const phase of ['ecc', 'conc'] as const)
      for (let i = 0; i <= 8; i++) {
        const P = demo.pose(i / 8, mode, phase);
        for (const s of SIDES) {
          const A = P.arms[s];
          const L = P.legs[s];
          const by = Math.hypot(...bendOf(A));
          if (by > 0.3 && angleBetween(crease(A), A.ant) > SPIN) go[s] = true;
          if (!most[s] || by > Math.hypot(...bendOf(most[s]))) most[s] = A;
          if (nearlyStraight(L) < 0.5) upsideDown[s] ||= soleUp(L);
          else slipped[s] ||= dot(kneecap(L), L.ant) < 0;
        }
      }
  const arm = (A: Arm): Arm => {
    if (!go[A.side]) return A;
    const ref = most[A.side]!;
    const sure = sstep(0.5, 4, Math.hypot(...bendOf(A)));
    const kept = carried(crease(ref), upperOf(ref), upperOf(A));
    return { ...A, ant: norm(across(sure > 0 ? mix3(kept, crease(A), sure) : kept, upperOf(A))) };
  };
  const leg = (L: Leg): Leg => (slipped[L.side] && !upsideDown[L.side] ? { ...L, ant: norm(mix3(L.ant, kneecap(L), nearlyStraight(L))) } : foot(L));
  return (P) => {
    const [aR, aL, lR, lL] = [arm(P.arms.R), arm(P.arms.L), leg(P.legs.R), leg(P.legs.L)];
    if (aR === P.arms.R && aL === P.arms.L && lR === P.legs.R && lL === P.legs.L) return P;
    return { ...P, arms: { R: aR, L: aL }, legs: { R: lR, L: lL } };
  };
}

/** The demo as the 3D plays it: the same movement, its poses settled and its hands where the lift says. */
export function inTheRound(flat: Demo, lift: Pick<Lift3D, 'bend' | 'hold' | 'reads'>): Demo {
  const settle = settler(flat, lift.bend);
  const { hold, reads } = lift;
  const demo = reads ? { ...flat, readouts: flat.readouts?.map((r) => ({ ...r, value: reads[r.label] ?? r.value })) } : flat;
  if (!hold) return { ...demo, pose: (p, mode, phase) => settle(demo.pose(p, mode, phase)) };
  /** (an arm that rolls by its bend keeps that roll when its hand is moved) */
  const kept = (A: Arm, was: Arm): Arm => ({ ...A, ant: norm(across(carried(was.ant, upperOf(was), upperOf(A)), upperOf(A))) });
  return {
    ...demo,
    pose: (p, mode, phase) => {
      const P = settle(demo.pose(p, mode, phase));
      const Q = hold(P, { p, mode });
      return lift.bend ? { ...Q, arms: { R: kept(Q.arms.R, P.arms.R), L: kept(Q.arms.L, P.arms.L) } } : Q;
    },
  };
}

/** Which way the elbow points, from the line between shoulder and hand. */
const poleOf = (A: Arm): V3 => norm(across(sub(A.e, A.s), norm(sub(A.h, A.s))));

/**
 * Carries what's in the hands a little way off (cm: forward, up, and out to
 * the side), the arms following: the 3D lifter is thicker than the flat
 * drawing's, so a dumbbell that just clears its outline there would brush the
 * thighs or the ribs here.
 */
export function nudge(P: Pose, by: V3, sides: readonly Side[] = SIDES): Pose {
  const arms = { ...P.arms };
  for (const s of sides) {
    const A = P.arms[s];
    const handDir = norm(sub(A.h, A.w));
    // (a straight wrist stays straight; a bent one keeps the hand as it was)
    const bent = angleBetween(handDir, sub(A.w, A.e)) > 2;
    arms[s] = armTo(P, s, { hand: add(A.h, [by[0], by[1], s === 'R' ? by[2] : -by[2]]), ...(bent && { handDir }), elbow: poleOf(A), palm: A.palm });
  }
  return { ...P, arms };
}

/** From an open hand's wrist down to what its palm is on. */
export const PALM = 4.2;

/**
 * Puts open hands flat on something. A demo's hand is a fist with its middle
 * 3.5 cm over the surface; an open one bends back at the wrist, so the wrist
 * comes down to just over it. An arm too short to follow brings the body along:
 * `tip` is the line the body swings about (the toes in a push-up); without
 * one the shoulder gives way, as it does when you lean on a bench.
 */
export function plant(P: Pose, o: { sides?: readonly Side[]; surface: number; fingers: V3; tip?: V3 }): Pose {
  const sides = o.sides ?? SIDES;
  const fingers = norm(o.fingers);
  const reach = BODY.upperArm + BODY.forearm - 0.4;
  const wrist = (s: Side): V3 => madd([P.arms[s].h[0], o.surface + PALM, P.arms[s].h[2]], fingers, -(BODY.forearmGrip - BODY.forearm) * 0.4);
  const short = (Q: Pose) => Math.max(...sides.map((s) => dist(Q.shoulder[s], wrist(s)) - reach));
  let Q = P;
  if (o.tip && short(P) > 0) {
    // (a push-up's shoulders come down a little with the hands; found by halving)
    const way = Math.sign(cross(sub(P.neck, o.tip), [0, -1, 0])[2]);
    let [a, b] = [0, 12];
    for (let i = 0; i < 20; i++) {
      const m = (a + b) / 2;
      if (short(swingPose(P, o.tip, [0, 0, 1], way * m)) > 0) a = m;
      else b = m;
    }
    Q = swungOver(P, o.tip, way * b);
  }
  const arms = { ...Q.arms };
  let shoulder = Q.shoulder;
  for (const s of sides) {
    const w = wrist(s);
    const gap = sub(w, shoulder[s]);
    const over = Math.max(0, Math.hypot(...gap) - reach);
    if (over > 0) shoulder = { ...shoulder, [s]: madd(shoulder[s], norm(gap), over) };
    arms[s] = armTo({ ...Q, shoulder }, s, { hand: madd(w, fingers, BODY.forearmGrip - BODY.forearm), handDir: fingers, elbow: poleOf(Q.arms[s]), palm: [0, -1, 0] });
  }
  return { ...Q, shoulder, arms };
}

/** The body tipped so many degrees about a line across the floor (+ is up, facing it), over feet that stay where they are. */
export function swungOver(P: Pose, tip: V3, deg: number): Pose {
  const Q = { ...swingPose(P, tip, [0, 0, 1], deg), legs: P.legs };
  return { ...Q, legs: { R: knees(Q, 'R'), L: knees(Q, 'L') } };
}

/** The feet stay where they were when the body swings over them: the legs, straight as they were, only turn. */
function knees(Q: Pose, s: Side): Leg {
  const L = Q.legs[s];
  const hip = Q.hipJoint[s];
  const was = L.hip;
  const a = norm(sub(L.ankle, was));
  const b = norm(sub(L.ankle, hip));
  const axis = cross(a, b);
  const sin = Math.hypot(...axis);
  if (sin < 1e-5) return { ...L, hip };
  const k = norm(axis);
  const deg = (Math.asin(Math.min(1, sin)) * 180) / Math.PI;
  return { ...L, hip, knee: madd(L.ankle, rot(sub(L.knee, L.ankle), k, deg), 1), ant: rot(L.ant, k, deg) };
}
