import type { Pose } from '../../body';
import { add, dot, madd, mix, mix3, norm, rot, solve, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { clear, reachOut, shift } from './clear';
import { atElbow, atHip, atKnee, beside, both, elbow, elbowTag, hands, hip, hipTag, knee, kneeTag } from './parts';
import { apart, handsTo, onRope, ropeClip } from './ropes';

/** A rope on a cable column: three crunches, a curl, a raise, a pull-through, face pulls and three triceps extensions. */

const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
const SIDE = { yaw: 8, pitch: 5 };
const strays = { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE } satisfies Lift3D['faults'][string];
const short = { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];

/* ---------- crunches: the rope held beside the head ---------- */

/** how far the ribs have curled from the pelvis's line, as the number under the picture measures it */
const spine: Lift3D['arcs'][number] = {
  id: 'spine',
  label: 'Spine',
  at: (P) => [madd(P.waist, P.pelvis.u, 30), P.waist, madd(P.waist, P.thorax.u, 30)],
  r: 27,
  tag: (P) => madd(P.waist, P.pelvis.f, -24),
};
const flat = (v: V3): V3 => norm([v[0], 0, v[2]]);
const twist: Lift3D['arcs'][number] = {
  id: 'twist',
  label: 'Twist',
  at: (P) => [madd(P.neck, flat(P.pelvis.r), 30), P.neck, madd(P.neck, flat(P.thorax.r), 30)],
  r: 27,
  tag: (P) => madd(P.neck, flat(P.thorax.r), 36),
};

/** The fists beside the ears, not in them. */
const byTheEars = (P: Pose): Pose => {
  const out = (s: 'R' | 'L') => madd([0, 0, 0], P.headF.r, s === 'R' ? 3.5 : -3.5);
  return nudge(nudge(P, out('R'), ['R']), mirrored(out('L')), ['L']);
};
/** (`nudge` counts the left hand's sideways step from the middle out) */
const mirrored = ([x, y, z]: V3): V3 => [x, y, -z];
/** Kneeling on the floor, not in it: hips that sit back press the drawing's knees under. */
const KNEE = 9;
const onKnees = (P: Pose): Pose => {
  const { knee: k, ankle: a } = P.legs.R;
  if (k[1] >= KNEE) return P;
  const up = (deg: number) => rot(sub(k, a), [0, 0, 1], deg);
  const deg = solve((d) => a[1] + up(d)[1] - KNEE, 0, 20);
  const at = add(a, rot(sub(P.legs.R.hip, a), [0, 0, 1], deg));
  return shift(P, [at[0] - P.legs.R.hip[0], at[1] - P.legs.R.hip[1], 0]);
};

const KNEELING = onRope({ column: { x: 112, y: 206, reach: 26 }, enters: 'little finger' });
const crunch: Lift3D = {
  ...KNEELING,
  open: { yaw: 24, pitch: 8 },
  hold: (P) => byTheEars(onKnees(P)),
  travel: beside(26),
  arcs: [spine],
  marks: [atHip, 'high', 'low'],
  faults: {
    hips: { at: (P) => [P.hip], r: 12, view: SIDE },
    short: { at: (P) => [P.waist], r: 13, arc: 'spine', view: SIDE },
  },
};
const oblique: Lift3D = {
  ...KNEELING,
  open: { yaw: 40, pitch: 9 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  hold: (P) => byTheEars(onKnees(P)),
  travel: (P) => madd(P.arms.R.h, P.headF.r, 8),
  arcs: [spine, twist],
  marks: [atHip, 'high', 'low'],
  faults: {
    hips: { at: (P) => [P.hip], r: 12, view: SIDE },
    straight: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'twist' },
  },
};
const standing: Lift3D = {
  ...onRope({ column: { x: -60, y: 210, reach: 26, yaw: 180 }, enters: 'little finger' }),
  open: { yaw: 24, pitch: 7 },
  hold: byTheEars,
  travel: beside(26),
  arcs: [spine],
  marks: [atKnee, 'high', 'low'],
  faults: {
    hips: { at: (P) => [P.base], r: 12, view: SIDE },
    half: { at: (P) => [P.neck], r: 11, arc: 'spine', view: SIDE },
  },
};

/* ---------- from a low pulley: a curl, a raise and a pull-through ---------- */

const hammer: Lift3D = {
  ...onRope({ column: { x: 104, y: 11, reach: 20 }, enters: 'little finger' }),
  open: { yaw: 30, pitch: 8 },
  // the fists start in front of the thighs, not in them
  hold: (P) => clear(P, { hang: true, touch: 4 }),
  travel: beside(32),
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { drift: strays, short },
};

const DOWN: V3 = [0, -1, 0];
const raise: Lift3D = {
  // (close behind the lifter, so the cable runs between the legs, not through the hips)
  ...onRope({ column: { x: -56, y: 11, reach: 20, yaw: 180 }, enters: 'little finger' }),
  open: { yaw: 26, pitch: 8 },
  hold: (P, { p }) => apart(P, mix(5, 10, p)),
  travel: beside(24),
  arcs: [{ id: 'lift', label: 'Arm lift', at: (P, s) => [madd(P.arms[s].s, DOWN, 30), P.arms[s].s, P.arms[s].e], r: 17, tag: (P, s) => add(P.arms[s].s, [-14, -14, 0]) }],
  marks: ['low', 'high', atElbow],
  faults: { fault: { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE }, rock: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE } },
};

const through: Lift3D = {
  ...onRope({ column: { x: -80, y: 13, reach: 22, yaw: 180 }, enters: 'little finger' }),
  open: { yaw: 28, pitch: 10 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  travel: beside(24),
  arcs: [
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
    { id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag },
  ],
  marks: ['low', atHip, (P, _l, _h, s) => P.legs[s].ball],
  faults: {
    squat: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee', view: SIDE },
    arms: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE },
  },
};

/* ---------- face pulls: a rope at head height ---------- */

/** half the way between the hands when the rope is pulled apart: the drawing's end up farther from each other than a rope is long */
const WIDE = 26;
/** Beside the ear, and just far enough forward that the rope goes round the face. */
const byTheEar = (P: Pose, way: 1 | -1): V3 => madd(madd(P.head, P.headF.f, 3), P.headF.r, WIDE * way);

const face: Lift3D = {
  bend: true,
  ...onRope({ column: { x: 132, y: 172, reach: 24 }, enters: 'little finger' }),
  open: { yaw: 36, pitch: 12 },
  hold: (P, { p, mode }) => {
    const Q = apart(P, mix(12, WIDE, sstep(0, 0.7, p)));
    return mode === 'low' ? Q : handsTo(Q, (A, way) => mix3(A.h, byTheEar(P, way), sstep(0.25, 1, p)));
  },
  travel: (P, s) => add(P.arms[s].h, [0, 0, s === 'R' ? 9 : -9]),
  arcs: elbows,
  marks: [atHip, atElbow, 'low'],
  faults: {
    low: { at: (P) => both((s) => P.arms[s].e), r: 9, view: { yaw: 40, pitch: 6 } },
    lean: { at: (P) => [P.neck], r: 11, view: SIDE },
  },
};

/* ---------- triceps: two overhead extensions facing away, and a pushdown ---------- */

const HEAD = { x: -82, y: 178, reach: 26, yaw: 180 };
/** the cable passes over the head, never through it */
const overHead = (P: Pose): Pose => {
  const swung = (deg: number): Pose => {
    const arm = (A: Pose['arms']['R']) => {
      const pt = (p: V3) => add(A.s, rot(sub(p, A.s), P.thorax.r, deg));
      const dir = (d: V3) => rot(d, P.thorax.r, deg);
      return { ...A, e: pt(A.e), w: pt(A.w), h: pt(A.h), ant: dir(A.ant), palm: dir(A.palm) };
    };
    return { ...P, arms: { R: arm(P.arms.R), L: arm(P.arms.L) } };
  };
  const clears = (deg: number) => {
    const Q = swung(deg);
    const h = hands(Q);
    const to = norm(sub(ropeClip(HEAD, Q), h));
    const n: V3 = [-to[1], to[0], 0];
    // how far the head's middle is under the line the cable takes
    return Math.abs(dot(sub(P.head, h), n)) - 13.5;
  };
  return hands(P)[0] < P.head[0] || clears(0) >= 0 ? P : swung(solve((d) => -clears(d), 0, 40));
};
const extension: Lift3D = {
  ...onRope({ column: HEAD, enters: 'thumb' }),
  bend: true,
  open: { yaw: 28, pitch: 7 },
  travel: beside(26),
  arcs: elbows,
  marks: [atKnee, 'low', 'high'],
  hold: (P, { mode }) => (mode === 'flare' ? apart(P, 17) : mode === 'pullover' ? overHead(P) : P),
  faults: {
    flare: { at: (P) => both((s) => P.arms[s].e), r: 8, view: { yaw: 78, pitch: 6 } },
    short: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE },
    pullover: { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE },
  },
};
const low: Lift3D = {
  ...extension,
  // (far enough back that the cable stays behind the head when the arms are straight)
  ...onRope({ column: { x: -128, y: 12, reach: 22, yaw: 180 }, enters: 'thumb' }),
  marks: [atHip, 'low', 'high'],
  hold: (P, { mode, p }) => (mode === 'flare' ? apart(P, mix(17, 20, p)) : P),
  faults: {
    flare: extension.faults.flare,
    short: extension.faults.short,
    arch: { at: (P) => [P.waist], r: 12, view: SIDE },
  },
};

const PRESS = { x: 116, y: 204, reach: 24 };
const pushdown: Lift3D = {
  ...onRope({ column: PRESS, enters: 'thumb' }),
  open: { yaw: 34, pitch: 7 },
  // the clip stays in front of the belly
  hold: (P) => reachOut(P, (Q) => ropeClip(PRESS, Q)),
  travel: beside(32),
  arcs: elbows,
  marks: [atElbow, 'high', 'low'],
  faults: { swing: strays, short },
};

export const LIFTS: Record<string, Lift3D> = {
  'cable-crunch': crunch,
  'oblique-cable-crunch': oblique,
  'standing-cable-crunch': standing,
  'rope-hammer-curl': hammer,
  'cable-front-raise': raise,
  'cable-pull-through': through,
  'face-pull': face,
  'overhead-cable-extension': extension,
  'overhead-rope-extension': low,
  'rope-pushdown': pushdown,
};
