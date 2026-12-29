import { arm as armTo, BODY, SIDES, sign, type Pose, type Trunk } from '../../body';
import { across, cross, DEG, dist, madd, mix3, mul, norm, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { reachOut, shift } from './clear';
import { atElbow, bar, beside, both, HEAVY, hands, hip, hipTag, knee, kneeTag, LOADED, lowBack, plates } from './parts';

/** Squats with a barbell: on the back, on the front of the shoulders, in the elbows, and with a safety bar. */

const legs: Lift3D['arcs'] = [
  { id: 'knee', label: 'Knee', at: knee, r: 13, tag: kneeTag },
  { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
];
const turnedHigh: Lift3D['faults'][string] = { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'knee', view: { yaw: 8, pitch: 5 } };

/* ---------- back squat ---------- */

const squatBar = bar(HEAVY);
const squat: Lift3D = {
  open: { yaw: 27, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  build: squatBar.build,
  ghost: squatBar.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.28],
  arcs: legs,
  marks: [
    (P, _l, _h, s) => mix3(P.arms[s].h, hands(P), 0.42),
    (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -11),
    'low',
    'high',
  ],
  faults: {
    cave: { at: (P) => both((s) => P.legs[s].knee), r: 9, view: { yaw: 76, pitch: 6 } },
    heels: { at: (P) => both((s) => P.legs[s].heel), r: 7 },
    round: { at: (P) => [lowBack(P)], r: 10, view: { yaw: -8, pitch: 6 } },
    goodmorning: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'hip' },
    half: turnedHigh,
  },
  plumb: { x: 3.5, top: 168 },
  wide: plates(0, 95, 146),
};

/* ---------- front squat ---------- */

/** the hands, out past the shoulders */
const RACK = 34;
/** the bar on the front of the 3D shoulders, from where the flat ones have it: ahead and up, in the trunk's own directions */
const ON_TOP = [3, 6.5];
/** how high the upper arms point at most, degrees from level: any higher and the bar would be in them, not on them */
const HIGH = 4;
/**
 * The front rack, seen in the round. In the flat drawing the hands sit so
 * close to the shoulders that the elbows meet in the middle, over the face.
 * With the hands wider and the wrists bent back under the bar, the elbows
 * point ahead of their own shoulders with the upper arms level, and drop
 * where the flat ones do.
 */
const frontRack = (flat: Pose): Pose => {
  const { f, u } = flat.thorax;
  const out = madd(madd([0, 0, 0], f, ON_TOP[0]), u, ON_TOP[1]);
  // the bar stays over the same spot on the feet and the lifter goes behind it, round the ankle, so the knees bend as much as they did
  const { hip: h, ankle } = flat.legs.R;
  const [x, y] = [h[0] - ankle[0], h[1] - ankle[1]];
  const P = shift(flat, [-out[0], Math.sqrt(y * y + x * x - (x - out[0]) ** 2) - y, 0]);
  const arms = { ...P.arms };
  for (const s of SIDES) {
    const A = P.arms[s];
    const k = sign(s);
    const hand: V3 = [A.h[0] + out[0], A.h[1] + out[1], k * RACK];
    const handDir = norm(madd([-f[0], -f[1], 0.25 * k], u, 0.55));
    // the elbow goes round the line from the shoulder to the wrist: ahead, and as high as it was
    const wrist = madd(hand, handDir, BODY.forearm - BODY.forearmGrip);
    const line = norm(sub(wrist, A.s));
    const far = dist(wrist, A.s);
    const along = (BODY.upperArm ** 2 - BODY.forearm ** 2 + far ** 2) / (2 * far);
    const up = norm(across([0, 1, 0], line));
    const ahead = norm(across(cross(line, up), line));
    const rise = Math.max(-1, Math.min(1, (Math.min(A.e[1] - A.s[1], BODY.upperArm * Math.sin(HIGH * DEG)) - along * line[1]) / (Math.sqrt(BODY.upperArm ** 2 - along ** 2) * up[1])));
    const elbow = madd(mul(up, rise), ahead, Math.sqrt(1 - rise * rise) * Math.sign(ahead[0]));
    arms[s] = armTo(P, s, { hand, handDir, elbow, palm: u });
  }
  return { ...P, arms };
};
const frontBar = bar(LOADED);
const front: Lift3D = {
  open: { yaw: 34, pitch: 8 },
  grip: { bar: [0, 0, 1] },
  hold: frontRack,
  build: frontBar.build,
  ghost: frontBar.ghost,
  travel: beside(44),
  arcs: legs,
  marks: [atElbow, 'low', 'high'],
  faults: {
    elbows: { at: (P) => both((s) => P.arms[s].e), r: 8, view: { yaw: 14, pitch: 5 } },
    half: turnedHigh,
  },
  plumb: { x: 3.5, top: 160 },
  wide: plates(4, 90, 146),
};

/* ---------- Zercher squat ---------- */

/** the crook of both elbows */
export const crook = (P: Pose): V3 => {
  const { e, h, s } = P.arms.R;
  const into = norm(sub(mix3(h, s, 0.5), e));
  return madd(mix3(e, P.arms.L.e, 0.5), [into[0], into[1], 0], 9);
};
const zercherBar = bar(LOADED, { at: crook });
const zercher: Lift3D = {
  open: { yaw: 36, pitch: 8 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  grip: { open: { R: 'fist', L: 'fist' } },
  hold: (P) => reachOut(P, crook),
  build: zercherBar.build,
  ghost: zercherBar.ghost,
  travel: beside(40, crook),
  arcs: legs,
  marks: ['low', 'high', atElbow],
  faults: {
    high: turnedHigh,
    fold: { at: (P) => [P.neck], r: 11, arc: 'hip', view: { yaw: 8, pitch: 5 } },
  },
  plumb: { x: 3.5, top: 150 },
  wide: plates(10, 60, 110),
};

/* ---------- safety bar squat ---------- */

/** the bar's own middle, behind the neck, under its pad */
const yoke = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.f, -8.5), t.thorax.u, -3);
/** from the bar's middle, in the trunk's own directions: where each arm of the yoke goes over the shoulder, and its handle's line */
const OVER: V3[] = [
  [0, 0, 10],
  [3, 7.4, 10.5],
  [9, 9.6, 11.5],
  [17, 8, 12.5],
  [24, 3, 13.4],
];
const HOLD: V3 = [35.5, -6, 14];
const handleLine = norm(sub(HOLD, OVER[4]));
const safetyBar = bar(
  // (its middle runs out past the shoulders before it bends down)
  {
    half: 92,
    sleeve: 66,
    plates: [[73, 22.5, 4.6]],
    bends: [
      [33, 0],
      [39, -6],
    ],
  },
  {
    at: yoke,
    along: (P) => P.thorax.r,
    up: (P) => P.thorax.u,
    // the padded yoke and its two handles
    fit(kit, g) {
      kit.rod([0, 0, -13], [0, 0, 13], 4, kit.pad, g, 28);
      for (const k of [-1, 1]) {
        const at = OVER.map(([x, y, z]): V3 => [x, y, k * z]);
        kit.ball([0, 0, k * 13], 4, kit.pad, g);
        for (let i = 0; i < at.length - 1; i++) {
          kit.rod(at[i], at[i + 1], 3.4, kit.pad, g, 24);
          kit.ball(at[i + 1], 3.4, kit.pad, g);
        }
        const h: V3 = [HOLD[0], HOLD[1], k * HOLD[2]];
        const along: V3 = [handleLine[0], handleLine[1], k * handleLine[2]];
        kit.rod(at[4], madd(h, along, -5), 1.3, kit.steel, g, 18);
        kit.rod(madd(h, along, -5.4), madd(h, along, 6), 1.6, kit.rubber, g, 18);
        kit.rod(madd(h, along, 6), madd(h, along, 7), 2.2, kit.steel, g, 18);
      }
    },
  },
);
const safety: Lift3D = {
  open: { yaw: 32, pitch: 9 },
  grip: {
    bar: (P, s) => {
      const { f, u, r } = P.thorax;
      return madd(madd(madd([0, 0, 0], f, handleLine[0]), u, handleLine[1]), r, handleLine[2] * sign(s));
    },
  },
  build: safetyBar.build,
  ghost: safetyBar.ghost,
  travel: beside(34, yoke),
  arcs: legs,
  // (the pad's on the shoulder, where it shows from the front too)
  marks: ['low', (P, _l, _h, s) => madd(madd(yoke(P), P.thorax.u, 9), P.thorax.r, 13 * sign(s)), (P, _l, _h, s) => P.arms[s].h],
  faults: {
    tip: { at: (P) => [P.neck], r: 11, arc: 'hip', view: { yaw: 8, pitch: 5 } },
    high: turnedHigh,
  },
  plumb: { x: 3.5, top: 168 },
  wide: plates(0, 95, 144),
};

export const LIFTS: Record<string, Lift3D> = { 'back-squat': squat, 'front-squat': front, 'zercher-squat': zercher, 'safety-bar-squat': safety };
