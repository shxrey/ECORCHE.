import { Matrix4, Quaternion, Vector3 } from 'three';
import { arms, footAngles, leg, pose, STAND_HIP, trunk, type Frame, type Pose, type Side } from '../body';
import { across, cross, len, madd, neg, norm, sub, type V3 } from '../math';

/**
 * The 3D mannequin's skeleton, worked out from body.ts's Pose (the same
 * joints and frames the 2D drawing uses), so every demo moves it as it is.
 *
 * Between a pose's joints sit helper bones that turn part of the way (the
 * shoulder and hip in thirds, the elbow and knee in halves, the forearm's
 * twist spread along it), which is what keeps the skin full at a deep squat
 * or an overhead reach. The generator (scripts/mannequin.ts) sculpts and
 * weights the body around the same bones in the rest pose below.
 */

export const TRUNK_BONES = ['pelvis', 'lumbar', 'thorax', 'neck', 'head'] as const;
export const SIDE_BONES = [
  'clav',
  'delt1',
  'delt2',
  'upper1',
  'upper2',
  'elbow',
  'fore1',
  'fore2',
  'wrist',
  'hand',
  'hip1',
  'hip2',
  'thigh',
  'knee',
  'shin',
  'foot',
  'toe',
] as const;
export type SideBone = (typeof SIDE_BONES)[number];
export type TrunkBone = (typeof TRUNK_BONES)[number];

const NT = TRUNK_BONES.length;
const NS = SIDE_BONES.length;
export const BONE_COUNT = NT + 2 * NS;
export const trunkBone = (b: TrunkBone) => TRUNK_BONES.indexOf(b);
export const sideBone = (b: SideBone, s: Side) => NT + SIDE_BONES.indexOf(b) + (s === 'L' ? NS : 0);
/** The same bone on the other side (trunk bones are their own). */
export const mirrorBone = (i: number) => (i < NT ? i : i < NT + NS ? i + NS : i - NS);

/** Standing, arms out and down, feet a little apart: halfway between the reaches the lifts ask for. */
export function restPose(): Pose {
  const t = trunk({ hip: [0, STAND_HIP - 0.3, 0] });
  const hand = (k: number): V3 => {
    const d = norm([0.13, -0.66, 0.74 * k]);
    return madd(t.shoulder[k > 0 ? 'R' : 'L'], d, 61);
  };
  const spec = (k: number) => ({ hand: hand(k), elbow: [-1, -0.25, 0.1 * k] as V3, palm: [0.75, -0.35, -0.6 * k] as V3 });
  const foot = (s: Side, k: number) => leg(t, s, { foot: [10, 0, 16 * k], ...footAngles(s, 0, 10) });
  return pose(t, arms(t, spec(1), spec(-1)), { R: foot('R', 1), L: foot('L', -1) });
}

/** How a lift holds its weight: the line of the bar through both hands. */
export interface Grip {
  /** the bar's direction, so the fists close round it even when the forearms come in at an angle */
  bar?: V3;
}

interface Bone {
  p: Vector3;
  q: Quaternion;
}

const _m = new Matrix4();
const vec = (v: V3) => new Vector3(v[0], v[1], v[2]);

/** A turn from its x and y directions (y wins; x is squared up to it). */
function basis(x: V3, y: V3): Quaternion {
  const Y = norm(y);
  let X = across(x, Y);
  X = len(X) > 1e-5 ? norm(X) : norm(across(Math.abs(Y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], Y));
  const Z = cross(X, Y);
  _m.set(X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, 0, 0, 0, 1);
  return new Quaternion().setFromRotationMatrix(_m);
}
const ofFrame = (F: Frame) => basis(F.f, F.u);
const half = (a: Quaternion, b: Quaternion, t = 0.5) => a.clone().slerp(b, t);
/** The direction a turn gives to the local z axis. */
const zOf = (q: Quaternion): V3 => {
  const v = new Vector3(0, 0, 1).applyQuaternion(q);
  return [v.x, v.y, v.z];
};

/** The rest pose's shoulder and hip turns, which the helper bones measure from. */
interface RestRel {
  arm: Record<Side, Quaternion>;
  leg: Record<Side, Quaternion>;
  clav: Record<Side, Vector3>;
  forearmTwist: Record<Side, number>;
}

const DOWN = new Vector3(0, -1, 0);
/** Where the collar bone turns, in the thorax's own directions from the base of the neck. */
const CLAV: V3 = [8, -4, 2.5];

/** A joint's helper turns: `swing` of the way the bone has swung from rest and `twist` of its roll. */
function partWay(parent: Quaternion, child: Quaternion, restRel: Quaternion, steps: [number, number][]): Quaternion[] {
  const rel = parent.clone().invert().multiply(child);
  const delta = rel.multiply(restRel.clone().invert());
  const a0 = DOWN.clone().applyQuaternion(restRel);
  const a1 = a0.clone().applyQuaternion(delta);
  const swing = new Quaternion().setFromUnitVectors(a0, a1);
  const twist = swing.clone().invert().multiply(delta);
  if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w);
  const id = new Quaternion();
  return steps.map(([s, t]) => parent.clone().multiply(half(id, swing, s)).multiply(half(id, twist, t)).multiply(restRel));
}

/** The signed angle about k that turns a onto b (both squared up to k). */
function twistAngle(a: V3, b: V3, k: V3): number {
  const A = norm(across(a, k));
  const B = norm(across(b, k));
  const c = cross(A, B);
  return Math.atan2(c[0] * k[0] + c[1] * k[1] + c[2] * k[2], A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
}

function place(P: Pose, grip: Grip, rest: RestRel | null): Bone[] {
  const out: Bone[] = new Array(BONE_COUNT);
  const put = (i: number, p: V3, q: Quaternion) => {
    out[i] = { p: vec(p), q };
  };
  const pel = ofFrame(P.pelvis);
  const lum = ofFrame(P.lumbar);
  const tho = ofFrame(P.thorax);
  const headQ = ofFrame(P.headF);
  put(trunkBone('pelvis'), P.hip, pel);
  put(trunkBone('lumbar'), P.base, half(pel, half(lum, tho, 0.25), 0.7));
  put(trunkBone('thorax'), P.waist, tho);
  put(trunkBone('neck'), P.neck, half(tho, headQ, 0.5));
  put(trunkBone('head'), P.neckTop, headQ);
  for (const s of ['R', 'L'] as Side[]) {
    const k = s === 'R' ? 1 : -1;
    const A = P.arms[s];
    const id = (b: SideBone) => sideBone(b, s);
    /* the shoulder girdle follows the joint as it rises or comes forward */
    const T = P.thorax;
    const c0 = madd(madd(madd(P.neck, T.f, CLAV[0]), T.u, CLAV[1]), T.r, CLAV[2] * k);
    const toJoint = vec(norm(sub(A.s, c0))).applyQuaternion(tho.clone().invert());
    const clav = rest ? tho.clone().multiply(new Quaternion().setFromUnitVectors(rest.clav[s], toJoint)) : tho.clone();
    put(id('clav'), c0, clav);
    /* the arm */
    const ua = norm(sub(A.e, A.s));
    const upper = basis(A.ant, neg(ua));
    const relArm = rest ? rest.arm[s] : tho.clone().invert().multiply(upper);
    const [d1, d2, u1] = partWay(tho, upper, relArm, [
      [0.36, 0.12],
      [0.74, 0.34],
      [1, 0.62],
    ]);
    put(id('delt1'), A.s, d1);
    put(id('delt2'), A.s, d2);
    put(id('upper1'), A.s, u1);
    put(id('upper2'), A.s, upper);
    const fa = norm(sub(A.w, A.e));
    // the elbow is a hinge: the forearm's front comes from the upper arm's side axis
    const hinge = zOf(upper);
    const fore = basis(cross(neg(fa), across(hinge, fa)), neg(fa));
    put(id('elbow'), A.e, half(upper, fore));
    put(id('fore1'), A.e, fore);
    const foreX = (() => {
      const v = new Vector3(1, 0, 0).applyQuaternion(fore);
      return [v.x, v.y, v.z] as V3;
    })();
    /* the hand, closed round the bar */
    const hd = norm(sub(A.h, A.w));
    let handQ: Quaternion;
    if (grip.bar) {
      const z0 = cross(across(A.palm, hd), neg(hd));
      const b = z0[0] * grip.bar[0] + z0[1] * grip.bar[1] + z0[2] * grip.bar[2] < 0 ? neg(grip.bar) : grip.bar;
      const y = norm(across(neg(hd), b));
      handQ = basis(cross(y, b), y);
    } else handQ = basis(A.palm, neg(hd));
    const palmX = (() => {
      const v = new Vector3(1, 0, 0).applyQuaternion(handQ);
      return [v.x, v.y, v.z] as V3;
    })();
    const up = neg(fa);
    const turn = twistAngle(foreX, palmX, up);
    const from = rest ? rest.forearmTwist[s] : turn;
    let extra = turn - from;
    while (extra > Math.PI) extra -= 2 * Math.PI;
    while (extra < -Math.PI) extra += 2 * Math.PI;
    const rolled = (t: number) => new Quaternion().setFromAxisAngle(vec(up), extra * t).multiply(fore);
    put(id('fore2'), A.e, rolled(0.45));
    put(id('wrist'), A.w, rolled(0.9));
    put(id('hand'), A.h, handQ);
    /* the leg */
    const L = P.legs[s];
    const th = norm(sub(L.knee, L.hip));
    const thigh = basis(L.ant, neg(th));
    const relLeg = rest ? rest.leg[s] : pel.clone().invert().multiply(thigh);
    const [h1, h2] = partWay(pel, thigh, relLeg, [
      [0.34, 0.3],
      [0.7, 0.65],
    ]);
    put(id('hip1'), L.hip, h1);
    put(id('hip2'), L.hip, h2);
    put(id('thigh'), L.hip, thigh);
    const sh = norm(sub(L.ankle, L.knee));
    const kneeHinge = zOf(thigh);
    const shin = basis(cross(neg(sh), across(kneeHinge, sh)), neg(sh));
    put(id('knee'), L.knee, half(thigh, shin));
    put(id('shin'), L.knee, shin);
    const footQ = basis(L.dir, L.up);
    put(id('foot'), L.ankle, footQ);
    // on tiptoe the toes stay flat on the floor
    const tip = L.dir[1] < -0.02 && L.ball[1] < 3 ? basis([L.dir[0], 0, L.dir[2]], [0, 1, 0]) : footQ;
    put(id('toe'), madd(L.ball, L.up, 1.6), tip);
  }
  return out;
}

let cached: { rel: RestRel; inverse: Matrix4[]; bones: Bone[] } | null = null;

/** The rest pose's bones, their inverses, and the turns the helpers measure from. */
export function restBones() {
  if (cached) return cached;
  const P = restPose();
  const first = place(P, {}, null);
  const tho = first[trunkBone('thorax')].q;
  const pel = first[trunkBone('pelvis')].q;
  const rel = { arm: {}, leg: {}, clav: {}, forearmTwist: {} } as RestRel;
  for (const s of ['R', 'L'] as Side[]) {
    rel.arm[s] = tho.clone().invert().multiply(first[sideBone('upper2', s)].q);
    rel.leg[s] = pel.clone().invert().multiply(first[sideBone('thigh', s)].q);
    const c = first[sideBone('clav', s)].p;
    rel.clav[s] = vec(P.arms[s].s).sub(c).normalize().applyQuaternion(tho.clone().invert());
    const A = P.arms[s];
    const x = (q: Quaternion): V3 => {
      const v = new Vector3(1, 0, 0).applyQuaternion(q);
      return [v.x, v.y, v.z];
    };
    rel.forearmTwist[s] = twistAngle(x(first[sideBone('fore1', s)].q), x(first[sideBone('hand', s)].q), neg(norm(sub(A.w, A.e))));
  }
  const bones = place(P, {}, rel);
  const one = new Vector3(1, 1, 1);
  const inverse = bones.map((b) => new Matrix4().compose(b.p, b.q, one).invert());
  cached = { rel, inverse, bones };
  return cached;
}

const _one = new Vector3(1, 1, 1);

/** Every bone's skinning matrix for a pose (from the rest pose to where it is now), 16 numbers each. */
export function skinMatrices(P: Pose, grip: Grip, out: Float32Array): Float32Array {
  const { rel, inverse } = restBones();
  const bones = place(P, grip, rel);
  for (let i = 0; i < BONE_COUNT; i++) {
    _m.compose(bones[i].p, bones[i].q, _one).multiply(inverse[i]);
    _m.toArray(out, i * 16);
  }
  return out;
}
