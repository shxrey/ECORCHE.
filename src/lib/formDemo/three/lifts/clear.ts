import { BODY, leg as legTo, SIDES, turnFrame, type Arm, type Pose, type Side } from '../../body';
import { add, DEG, dist, dot, madd, mix, mix3, norm, rot, solve, sub, type V3 } from '../../math';
import { carried, nudge } from '../settle';
import { hands } from './parts';

/**
 * Keeps a bar on the outside of the lifter. The flat drawings can run one
 * through the thighs or the ribs without it showing; in the round it would
 * disappear into them, and the 3D body is thicker besides. So where a bar
 * would be inside, it slides along the skin instead.
 */

/** How far the 3D skin stands in front of each bone line, from its near end to its far one, cm (measured on the mannequin). */
const THIGH = [9.6, 9, 9, 9, 8.6, 7.1, 6.2, 6.1];
const SHIN = [5.6, 5.3, 4.8, 4.5, 4.1, 3.7, 3.4, 3.1];
const LOIN = [14.2, 14.2, 14.5, 14.9, 15.3, 15.8, 16, 16.6];
const HIPS = [10.2, 10.8];
const CHEST = [16.7, 17.7, 17.9, 18.6, 18.9, 18.9, 16.4, 13.4];
const along = (l: number[], t: number) => {
  const i = Math.min(l.length - 2, Math.floor(t * (l.length - 1)));
  return mix(l[i], l[i + 1], t * (l.length - 1) - i);
};
/** The bar's own half thickness, just touching. */
const TOUCH = 1.5;

/** The front of the legs at a height: the farthest forward either reaches there. */
function legsAt(P: Pose, y: number, touch = TOUCH): number {
  let x = -Infinity;
  for (const s of SIDES) {
    const L = P.legs[s];
    for (const [a, b, r] of [
      [L.hip, L.knee, THIGH],
      [L.knee, L.ankle, SHIN],
    ] as const)
      for (let i = 0; i <= 14; i++) {
        const c = mix3(a, b, i / 14);
        const by = along(r, i / 14) + touch;
        const h = Math.abs(y - c[1]);
        if (h < by) x = Math.max(x, c[0] + Math.sqrt(by * by - h * h));
      }
  }
  return x;
}

/** How far a point has to move out along the trunk's front to be on it, and which way that is. */
export function offTrunk(P: Pose, b: V3, touch = TOUCH): V3 {
  for (const [from, F, long, r] of [
    [P.waist, P.thorax, BODY.thorax, CHEST],
    [P.base, P.lumbar, BODY.lumbar, LOIN],
    [P.hip, P.pelvis, 8, HIPS],
  ] as const) {
    const t = dot(sub(b, from), F.u) / long;
    if (t < 0 || t > 1) continue;
    return madd([0, 0, 0], F.f, Math.max(0, along(r, t) + touch - dot(sub(b, from), F.f)));
  }
  return [0, 0, 0];
}

/**
 * A bar in straight arms (`hang`) keeps its distance from the shoulders as
 * it's moved, so the elbows stay as they were. `low` is as far down as it
 * goes: its plates' own radius, on the floor. `touch` is half its thickness:
 * with a rope there's no bar, and it's the fists that have to clear.
 */
export function clear(P: Pose, { hang = false, low = 0, touch = TOUCH } = {}): Pose {
  const from = hands(P);
  const S = P.shoulder.R;
  const reach = Math.hypot(from[0] - S[0], from[1] - S[1]);
  let b = from;
  for (let i = 0; i < 4; i++) {
    b = add(b, offTrunk(P, b, touch));
    b = [Math.max(b[0], legsAt(P, b[1], touch)), b[1], 0];
    const dx = b[0] - S[0];
    if (hang && b[0] !== from[0] && Math.abs(dx) < reach) b = [b[0], S[1] - Math.sqrt(reach * reach - dx * dx), 0];
  }
  const by = sub([b[0], Math.max(b[1], low), 0], from);
  return Math.hypot(...by) < 0.01 ? P : nudge(P, by);
}

/** The lifter moved a little over feet that stay where they are (forward, up). */
export function shift(P: Pose, by: V3): Pose {
  const pt = (p: V3) => add(p, by);
  const both = <T,>(f: (s: 'R' | 'L') => T) => ({ R: f('R'), L: f('L') });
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
      return legTo(Q, s, { ankle: L.ankle, dir: L.dir, up: L.up, knee: sub(L.knee, mix3(L.hip, L.ankle, 0.5)) });
    }),
  };
}

/** Swings both arms forward from the shoulder, bent as they are, until what they carry (at `at`) is off the trunk. */
export function reachOut(P: Pose, at: (P: Pose) => V3): Pose {
  const swung = (deg: number): Pose => {
    const arm = (A: Arm): Arm => {
      const pt = (p: V3) => add(A.s, rot(sub(p, A.s), P.thorax.r, deg * way));
      const dir = (d: V3) => rot(d, P.thorax.r, deg * way);
      return { ...A, e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) };
    };
    return { ...P, arms: { R: arm(P.arms.R), L: arm(P.arms.L) } };
  };
  // (whichever way round takes "down" forward)
  const way = Math.sign(dot(rot(P.thorax.u, P.thorax.r, -90), P.thorax.f)) || 1;
  const inside = (deg: number) => {
    const Q = swung(deg);
    return Math.hypot(...offTrunk(Q, at(Q))) - 0.05;
  };
  return inside(0) <= 0 ? P : swung(solve(inside, 0, 45));
}

/** Rests the head of someone lying down on the floor, however high the hips are: the chin tucks, as it does. `y` is the middle of the head. */
export function headUp(P: Pose, y: number): Pose {
  const nod = (deg: number): Pose => {
    const headF = turnFrame(P.headF, P.headF.r, -deg);
    const neckTop = madd(madd(P.neck, norm(add(P.thorax.u, headF.u)), BODY.neck), headF.f, 1.5);
    return { ...P, headF, neckTop, head: madd(madd(neckTop, headF.u, 8.5), headF.f, 1.5) };
  };
  return P.head[1] >= y ? P : nod(solve((deg) => nod(deg).head[1] - y, 0, 60));
}

/** how steeply the upper arms lie on a preacher bench's pad, at most, degrees */
const LIES = 44;
/**
 * "Elbows lifting": the flat drawing tips the upper arms down through its pad.
 * Here they come up off it, as the words say.
 */
export function offPad(P: Pose): Pose {
  const arm = (A: Arm): Arm => {
    const [x, y] = sub(A.e, A.s);
    const deg = 1.7 * (Math.atan2(-y, x) / DEG - LIES);
    if (deg <= 0) return A;
    const dir = (v: V3) => rot(v, [0, 0, 1], deg);
    const pt = (p: V3) => add(A.s, dir(sub(p, A.s)));
    return { ...A, e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) };
  };
  return { ...P, arms: { R: arm(P.arms.R), L: arm(P.arms.L) } };
}

/** Slides the forearms along the thighs, the wrists bent as they were: the knees are thicker in 3D, and the bar has to clear them. */
export function pastKnees(P: Pose, by: V3): Pose {
  const Q = nudge(P, by);
  const arm = (s: Side): Arm => {
    const [A, B] = [P.arms[s], Q.arms[s]];
    const [a, b] = [norm(sub(A.w, A.e)), norm(sub(B.w, B.e))];
    const [x, y] = carried(sub(A.h, A.w), a, b);
    return { ...B, h: madd(B.w, norm([x, y, 0]), dist(A.h, A.w)), palm: carried(A.palm, a, b) };
  };
  return { ...Q, arms: { R: arm('R'), L: arm('L') } };
}
