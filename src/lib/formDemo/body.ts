import { add, across, angleAt, clamp, cross, dist, len, madd, mul, neg, norm, reach, rot, sub, type V3 } from './math';

/**
 * The lifter: a jointed body built from a few numbers (where the hips are,
 * how far the trunk leans, where the hands and feet go). The joints are
 * worked out here; ./draw.ts draws them from any side.
 */

export type Side = 'R' | 'L';
export const SIDES: readonly Side[] = ['R', 'L'];
/** +1 for the right side (toward +z), -1 for the left. */
export const sign = (s: Side) => (s === 'R' ? 1 : -1);
export type Sides<T> = Record<Side, T>;

/** A body part's directions: forward, up and toward the lifter's right (unit vectors). */
export interface Frame {
  f: V3;
  u: V3;
  r: V3;
}

const WORLD: Frame = { f: [1, 0, 0], u: [0, 1, 0], r: [0, 0, 1] };
export const turnFrame = (F: Frame, axis: V3, deg: number): Frame => ({ f: rot(F.f, axis, deg), u: rot(F.u, axis, deg), r: rot(F.r, axis, deg) });

/** Lengths, in about centimetres, for a lifter about 178 cm tall. */
export const BODY = {
  hipHalf: 9,
  thigh: 43,
  shin: 43,
  /** the ankle joint above the sole */
  ankleUp: 8,
  /** ball of the foot ahead of the ankle */
  ballAhead: 14,
  lumbar: 18,
  thorax: 28,
  shoulderHalf: 18,
  upperArm: 30,
  /** elbow to the middle of the fist */
  forearmGrip: 32,
  /** elbow to wrist */
  forearm: 25,
  neck: 9,
} as const;

/** Hip height standing with the knees just off locked. */
export const STAND_HIP = 93.6;

export interface TrunkSpec {
  /** the point midway between the hip joints */
  hip: V3;
  /** the pelvis tipped forward from upright, degrees (+ forward, - back; -90 = lying face up, head toward -x) */
  lean?: number;
  /** extra bend in the lower back: + rounds forward, - arches */
  lumbar?: number;
  /** extra bend in the upper back: + rounds forward, - arches */
  thoracic?: number;
  /** head: + chin down, - looking up */
  nod?: number;
  /** the whole body turned about the vertical, degrees (+ toward the lifter's left) */
  turn?: number;
  /** side bend of the trunk, degrees (+ toward the lifter's right) */
  bend?: number;
  /** shoulder blades raised (a shrug), cm */
  elev?: number | Partial<Sides<number>>;
  /** shoulder blades forward (+, reaching) or squeezed back (-), cm */
  protract?: number | Partial<Sides<number>>;
}

export interface Trunk {
  hip: V3;
  pelvis: Frame;
  lumbar: Frame;
  thorax: Frame;
  headF: Frame;
  /** where the spine meets the pelvis */
  base: V3;
  waist: V3;
  /** the base of the neck */
  neck: V3;
  neckTop: V3;
  head: V3;
  shoulder: Sides<V3>;
  hipJoint: Sides<V3>;
  elev: Sides<number>;
  protract: Sides<number>;
}

const bySide = (v: number | Partial<Sides<number>> | undefined): Sides<number> =>
  typeof v === 'number' ? { R: v, L: v } : { R: v?.R ?? 0, L: v?.L ?? 0 };

export function trunk(spec: TrunkSpec): Trunk {
  let F = WORLD;
  if (spec.turn) F = turnFrame(F, F.u, spec.turn);
  if (spec.bend) F = turnFrame(F, F.f, spec.bend);
  const pelvis = turnFrame(F, F.r, -(spec.lean ?? 0));
  const lumbar = turnFrame(pelvis, pelvis.r, -(spec.lumbar ?? 0));
  const thorax = turnFrame(lumbar, lumbar.r, -(spec.thoracic ?? 0));
  const headF = turnFrame(thorax, thorax.r, -(spec.nod ?? 0));
  const hip = spec.hip;
  const base = madd(madd(hip, pelvis.u, 8), pelvis.f, -4);
  const waist = madd(base, lumbar.u, BODY.lumbar);
  const neck = madd(waist, thorax.u, BODY.thorax);
  const neckDir = norm(add(thorax.u, headF.u));
  const neckTop = madd(madd(neck, neckDir, BODY.neck), headF.f, 1.5);
  const head = madd(madd(neckTop, headF.u, 8.5), headF.f, 1.5);
  const elev = bySide(spec.elev);
  const protract = bySide(spec.protract);
  const shoulder = {} as Sides<V3>;
  const hipJoint = {} as Sides<V3>;
  for (const s of SIDES) {
    const k = sign(s);
    const pr = protract[s];
    let p = madd(neck, thorax.u, -5 + elev[s]);
    p = madd(p, thorax.f, 3 + pr);
    shoulder[s] = madd(p, thorax.r, k * (BODY.shoulderHalf - 0.3 * Math.max(0, pr) + 0.15 * Math.min(0, pr)));
    hipJoint[s] = madd(hip, pelvis.r, k * BODY.hipHalf);
  }
  return { hip, pelvis, lumbar, thorax, headF, base, waist, neck, neckTop, head, shoulder, hipJoint, elev, protract };
}

export interface Arm {
  side: Side;
  s: V3;
  e: V3;
  w: V3;
  /** the middle of the fist (where a handle sits) */
  h: V3;
  /** the upper arm's front (the biceps side) */
  ant: V3;
  /** which way the palm faces */
  palm: V3;
  /** how far the hand is from where it was asked to go (0 when it reached) */
  miss: number;
}

export interface ArmSpec {
  /** where the middle of the fist goes */
  hand: V3;
  /** which way the elbow points (roughly) */
  elbow: V3;
  /** which way the palm faces (default: toward the inside of the elbow's bend) */
  palm?: V3;
  /** which way the elbow's crease (the biceps) faces while the arm is nearly straight (default: the chest's forward) */
  crease?: V3;
  /** the hand bent at the wrist: the direction from the wrist to the middle of the fist (default: straight on from the forearm) */
  handDir?: V3;
}

export function arm(t: Trunk, side: Side, spec: ArmSpec): Arm {
  const s = t.shoulder[side];
  const grip = BODY.forearmGrip - BODY.forearm;
  let e: V3;
  let h: V3;
  let w: V3;
  let bend: V3;
  if (spec.handDir) {
    // a bent wrist: reach for the wrist, then the hand goes its own way
    const hd = norm(spec.handDir);
    const r = reach(s, madd(spec.hand, hd, -grip), BODY.upperArm, BODY.forearm, spec.elbow);
    e = r.mid;
    w = r.end;
    h = madd(w, hd, grip);
    bend = r.bend;
  } else {
    const r = reach(s, spec.hand, BODY.upperArm, BODY.forearmGrip, spec.elbow);
    e = r.mid;
    h = r.end;
    bend = r.bend;
    w = madd(e, norm(sub(h, e)), BODY.forearm);
  }
  const axis = norm(sub(e, s));
  // The biceps face the inside of the elbow's bend; with the arm nearly
  // straight that's poorly defined, so lean on the crease hint instead.
  const elbowAngle = angleAt(s, e, h);
  const inner = across(neg(bend), axis);
  const hint = across(spec.crease ?? t.thorax.f, axis);
  const wBend = clamp((168 - elbowAngle) / 28, 0, 1);
  let ant = add(mul(len(inner) > 1e-3 ? norm(inner) : hint, wBend), mul(len(hint) > 1e-3 ? norm(hint) : inner, 1 - wBend));
  ant = len(ant) > 1e-3 ? norm(ant) : norm(across(t.thorax.f, axis));
  const palm = spec.palm ? norm(spec.palm) : ant;
  return { side, s, e, w, h, ant, palm, miss: dist(h, spec.hand) };
}

export interface Leg {
  side: Side;
  hip: V3;
  knee: V3;
  ankle: V3;
  heel: V3;
  ball: V3;
  toe: V3;
  /** the thigh's front (the kneecap side) */
  ant: V3;
  /** the sole's direction, heel to toe */
  dir: V3;
  /** the sole's up */
  up: V3;
  miss: number;
}

export interface LegSpec {
  /** the ball of the foot, at the sole */
  foot?: V3;
  /** or the ankle joint itself */
  ankle?: V3;
  /** heel → toe (default straight ahead, level) */
  dir?: V3;
  /** the sole's up (default straight up) */
  up?: V3;
  /** which way the knee points (default: where the toes point) */
  knee?: V3;
}

/** A foot's direction and up from its pitch (+ heel raised) and toe-out (+ toes turned out), degrees. */
export function footAngles(side: Side, pitch = 0, toeOut = 0): { dir: V3; up: V3 } {
  const flat = rot([1, 0, 0], [0, 1, 0], -sign(side) * toeOut);
  const lateral = norm(cross(flat, [0, 1, 0]));
  return { dir: rot(flat, lateral, -pitch), up: rot([0, 1, 0], lateral, -pitch) };
}

/** Where the ankle joint sits for the ball of a foot placed at `ball`, facing dir, sole up `up`. */
export const ankleOver = (ball: V3, dir: V3, up: V3): V3 => madd(madd(ball, norm(dir), -BODY.ballAhead), norm(up), BODY.ankleUp);

export function leg(t: Trunk, side: Side, spec: LegSpec): Leg {
  const dir = norm(spec.dir ?? [1, 0, 0]);
  const up = norm(spec.up ?? [0, 1, 0]);
  const wantAnkle = spec.ankle ?? madd(madd(spec.foot ?? [t.hip[0], 0, t.hipJoint[side][2]], dir, -BODY.ballAhead), up, BODY.ankleUp);
  const pole = spec.knee ?? across(dir, up);
  const hip = t.hipJoint[side];
  const { mid: knee, end: ankle, bend } = reach(hip, wantAnkle, BODY.thigh, BODY.shin, len(pole) > 1e-3 ? pole : t.pelvis.f);
  const heel = madd(madd(ankle, dir, -5.5), up, -6.5);
  const ball = madd(madd(ankle, dir, BODY.ballAhead), up, -BODY.ankleUp);
  const toe = madd(madd(ball, dir, 6.5), up, 0.6);
  const axis = norm(sub(knee, hip));
  // the kneecap faces the way the knee sticks out
  let ant = across(bend, axis);
  ant = len(ant) > 1e-3 ? norm(ant) : t.pelvis.f;
  return { side, hip, knee, ankle, heel, ball, toe, ant, dir, up, miss: dist(ankle, wantAnkle) };
}

export interface Pose extends Trunk {
  arms: Sides<Arm>;
  legs: Sides<Leg>;
}

export const pose = (t: Trunk, arms: Sides<Arm>, legs: Sides<Leg>): Pose => ({ ...t, arms, legs });

/** Both arms from one spec each. */
export const arms = (t: Trunk, R: ArmSpec, L: ArmSpec): Sides<Arm> => ({ R: arm(t, 'R', R), L: arm(t, 'L', L) });
/** Both legs from one spec each. */
export const legs = (t: Trunk, R: LegSpec, L: LegSpec): Sides<Leg> => ({ R: leg(t, 'R', R), L: leg(t, 'L', L) });

/** Mirrors a right-side point to the left (z → -z). */
export const mirror = (p: V3): V3 => [p[0], p[1], -p[2]];

/** Feet flat, side by side: the balls of the feet at x, half-width apart, toes out. */
export function stance(t: Trunk, x: number, half: number, toeOut = 8, y = 0, knee?: Sides<V3>): Sides<Leg> {
  return {
    R: leg(t, 'R', { foot: [x, y, half], ...footAngles('R', 0, toeOut), knee: knee?.R }),
    L: leg(t, 'L', { foot: [x, y, -half], ...footAngles('L', 0, toeOut), knee: knee?.L }),
  };
}

/** The whole pose turned about a line (through c, along the unit axis) by deg: a body swinging from a bar. */
export function swingPose(P: Pose, c: V3, axis: V3, deg: number): Pose {
  if (!deg) return P;
  const pt = (v: V3): V3 => add(c, rot(sub(v, c), axis, deg));
  const dir = (v: V3): V3 => rot(v, axis, deg);
  const fr = (F: Frame): Frame => ({ f: dir(F.f), u: dir(F.u), r: dir(F.r) });
  const sides = <T,>(o: Sides<T>, f: (x: T) => T): Sides<T> => ({ R: f(o.R), L: f(o.L) });
  return {
    ...P,
    hip: pt(P.hip),
    pelvis: fr(P.pelvis),
    lumbar: fr(P.lumbar),
    thorax: fr(P.thorax),
    headF: fr(P.headF),
    base: pt(P.base),
    waist: pt(P.waist),
    neck: pt(P.neck),
    neckTop: pt(P.neckTop),
    head: pt(P.head),
    shoulder: sides(P.shoulder, pt),
    hipJoint: sides(P.hipJoint, pt),
    arms: sides(P.arms, (A) => ({ ...A, s: pt(A.s), e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) })),
    legs: sides(P.legs, (L) => ({
      ...L,
      hip: pt(L.hip),
      knee: pt(L.knee),
      ankle: pt(L.ankle),
      heel: pt(L.heel),
      ball: pt(L.ball),
      toe: pt(L.toe),
      ant: dir(L.ant),
      dir: dir(L.dir),
      up: dir(L.up),
    })),
  };
}

/** A point in a frame: o + f·x + u·y + r·z. */
export const inFrame = (o: V3, F: Frame, x: number, y: number, z: number): V3 => madd(madd(madd(o, F.f, x), F.u, y), F.r, z);

/** The arm hanging straight down at the side, palm in, from the trunk. */
export function hang(t: Trunk, side: Side, forward = 0, out = 2): ArmSpec {
  const k = sign(side);
  const s = t.shoulder[side];
  const down = neg(t.thorax.u);
  const hand = madd(madd(madd(s, down, 61.5), t.thorax.f, forward), t.thorax.r, k * out);
  return { hand, elbow: neg(t.thorax.f), palm: mul(t.thorax.r, -k) };
}

/** Hand resting on the hip (for the free arm in one-arm lifts). */
export function handOnHip(t: Trunk, side: Side): ArmSpec {
  const k = sign(side);
  const hand = inFrame(t.hip, t.pelvis, 1, 12, k * 17);
  return { hand, elbow: add(mul(t.thorax.r, k), mul(t.thorax.f, -0.4)), palm: mul(t.thorax.r, -k) };
}
