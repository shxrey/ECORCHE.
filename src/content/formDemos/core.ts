import { arms, leg, pose, sign, swingPose, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { CAMS, floor, label, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, rod, rope } from '@/lib/formDemo/kit';
import { DEG, madd, mix, mix3, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';

/**
 * Core, push day: Cable Crunches (push-a8: kneeling, round the spine and
 * crunch the chest toward the pelvis, hips still) and Hanging Leg Raises
 * (push-b8: curl the pelvis up toward the ribs, not just swing the legs).
 */

const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];

/* ---------- Cable Crunches ---------- */

const KNEEL_HIP: V3 = [-6, 52, 0];

function crunchPose(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const q = smooth(p);
  let hip = KNEEL_HIP;
  let lean = mix(12, 22, q);
  let curl = mix(0, 32, q);
  if (mode === 'hips') {
    hip = [mix(-6, -20, q), mix(52, 41, q), 0];
    lean = mix(12, 62, q);
    curl = mix(0, 6, q);
  }
  if (mode === 'short') curl = mix(0, 9, q);
  const t = trunk({ hip, lean, lumbar: curl, thoracic: curl, nod: mix(8, 24, q) });
  const H = t.headF;
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: madd(madd(madd(t.head, H.r, k * 9.5), H.f, 3), H.u, -6), elbow: [0.4, -0.9, 0.5 * k] as V3, palm: [0, 0, -k] as V3 };
  };
  const knees = (s: Side) => leg(t, s, { ankle: [-40, 9, sign(s) * 12], dir: [-1, 0, 0], up: [0, 1, 0], knee: [1, -0.5, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: knees('R'), L: knees('L') });
}

const spineCurl = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.pelvis.u[0] * P.thorax.u[0] + P.pelvis.u[1] * P.thorax.u[1] + P.pelvis.u[2] * P.thorax.u[2]))) / DEG;

export const cableCrunch: Demo = {
  id: 'cable-crunch',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: TEMPO,
  words: { ecc: 'Uncurl', conc: 'Crunch', top: 'Squeeze' },
  muscles: [
    { m: 'abs', act: 0.9 },
    { m: 'obliques', act: 0.4 },
    { m: 'hipFlexors', act: 0.15 },
  ],
  pose: crunchPose,
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    const pl = column(cv, 46, 0, 205, [-6, 0, 0]);
    const clip = madd(madd(P.head, P.headF.u, 13), P.headF.f, 4);
    cableLine(cv, pl, clip);
    rope(cv, clip, [P.arms.R.h, P.arms.L.h]);
    if (mode === 'hips' && p > 0.3) cv.over.push(warn(cv, P.hip, 8));
    if (p > 0.7 && mode === 'right') cv.over.push(label(cv, P.waist, 'spine rounds', { dx: -12, dy: -6, anchor: 'end' }));
    if (mode === 'short' && p > 0.6) cv.over.push(label(cv, P.waist, 'back stays flat', { dx: -12, dy: -6, anchor: 'end', bad: true }));
  },
  readouts: [
    {
      label: 'Spine curl',
      value: spineCurl,
      hint: (v, mode) => (mode === 'hips' ? { text: 'bending at the hips', bad: true } : v > 45 ? 'fully crunched' : v < 8 ? 'tall' : ''),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Kneel facing the cable stack and hold the rope just in front of your head, hands by your ears. Hips over your knees.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 16, q[1] - 6];
      },
    },
    {
      title: 'Crunch',
      text: 'Round your back on purpose and crunch your chest down toward your pelvis. Your hips stay where they are.',
      at: startOf(TEMPO, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] + 18, q[1] + 4];
      },
    },
    {
      title: 'Uncurl',
      text: 'Uncurl for 3 seconds back to tall, and stretch for 1 second at the top.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.neck);
        return [q[0] - 16, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'hips',
      label: 'Bending at the hips',
      looks: 'Your hips sit back and your back stays flat, so you bow forward instead of curling.',
      why: 'Your hip flexors and bodyweight pull the rope down, not your abs.',
      fix: 'Keep your hips over your knees, and crunch by rounding your spine.',
    },
    {
      id: 'short',
      label: 'Not rounding',
      looks: 'Your back stays flat and your head just nods.',
      why: 'Your abs work by curling the spine, so with a flat back they barely work.',
      fix: 'Round your back on purpose, ribs toward your pelvis.',
    },
  ],
};

/* ---------- Hanging Leg Raises ---------- */

const BAR_Y = 224;
const GRIP = 24;

function hangPose(p: number, mode: string, phase: PhaseKind): Pose {
  const q = smooth(p);
  const tilt = mode === 'legs' ? 0 : 30 * sstep(0.55, 1, q);
  const raise = mode === 'legs' ? mix(0, 88, q) : mix(0, 92, q);
  // hang the trunk from the hands: build it, then move it so the shoulders sit under the bar
  const build = (hip: V3) => trunk({ hip, lean: -tilt, lumbar: tilt * 0.92, thoracic: tilt * 0.08, elev: 3, nod: 4 });
  const probe = build([0, 100, 0]);
  const S = mix3(probe.shoulder.R, probe.shoulder.L, 0.5);
  const hip: V3 = [-S[0], 100 + (BAR_Y - 59.5) - S[1], 0];
  const t = build(hip);
  const spec = (s: Side) => ({ hand: [0, BAR_Y, sign(s) * GRIP] as V3, elbow: [-0.3, 0, sign(s)] as V3, palm: [1, 0, 0] as V3 });
  const legOf = (s: Side) => {
    const a = (raise + tilt) * DEG;
    const thigh: V3 = [Math.sin(a), -Math.cos(a), 0];
    const knee = madd(t.hipJoint[s], thigh, 43);
    const b = a - 22 * DEG;
    const shin: V3 = [Math.sin(b), -Math.cos(b), 0];
    const ankle = madd(knee, shin, 43);
    return leg(t, s, { ankle, dir: [Math.cos(b), Math.sin(b), 0], up: [-shin[0], -shin[1], 0], knee: [Math.cos(a), Math.sin(a), 0] });
  };
  const P = pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
  if (mode === 'swing') {
    const ang = phase === 'ecc' ? -10 * Math.sin(Math.PI * q) : 12 * Math.sin(Math.PI * q);
    return swingPose(P, [0, BAR_Y, 0], [0, 0, 1], ang);
  }
  return P;
}

const hipFlex = (P: Pose) => {
  const th = sub(P.legs.R.knee, P.legs.R.hip);
  return Math.atan2(th[0], -th[1]) / DEG;
};

export const hangingLegRaise: Demo = {
  id: 'hanging-leg-raise',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: TEMPO,
  words: { ecc: 'Lower', conc: 'Raise', top: 'Curl' },
  muscles: [
    { m: 'lowerAbs', act: 0.88 },
    { m: 'abs', act: 0.5 },
    { m: 'hipFlexors', act: 0.45 },
    { m: 'obliques', act: 0.3 },
  ],
  pose: hangPose,
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 70));
    rod(cv, [0, BAR_Y, -60], [0, BAR_Y, 60], 1.8, -5);
    if (mode === 'legs' && p > 0.7) cv.over.push(label(cv, P.hip, 'pelvis not curling', { dx: -12, anchor: 'end', bad: true }));
    if (mode === 'right' && p > 0.85) cv.over.push(label(cv, P.hip, 'pelvis curls up', { dx: -12, anchor: 'end' }));
    if (mode === 'swing' && p > 0.08 && p < 0.92) cv.over.push(warn(cv, P.hip, 8));
  },
  readouts: [
    {
      label: 'Legs',
      value: hipFlex,
      show: (v) => `${Math.round(v)}°`,
      hint: (v, mode) => (v > 100 ? 'pelvis curled up' : v > 80 ? (mode === 'legs' ? { text: 'legs only, no curl', bad: true } : 'level') : 'hanging'),
    },
  ],
  steps: [
    {
      title: 'Hang',
      text: 'Hang from a bar or straps, shoulders engaged, legs together with a soft bend at the knees.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 16, q[1]];
      },
    },
    {
      title: 'Raise and curl',
      text: 'Raise your legs, then curl your pelvis up toward your ribs. That tilt at the top is what works the lower abs.',
      at: startOf(TEMPO, 'top') + 0.25,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 6, q[1] - 13];
      },
    },
    {
      title: 'Lower',
      text: 'Lower under control for 3 seconds. Don’t let momentum swing you.',
      at: startOf(TEMPO, 'ecc') + 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'legs',
      label: 'Legs only',
      looks: 'Lifting your legs to level and stopping, with your pelvis never tilting up.',
      why: 'Your hip flexors do the lifting. The lower abs only work hard when the pelvis curls up toward the ribs.',
      fix: 'Once your legs are up, keep going: curl your pelvis up and back.',
    },
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'Your whole body swings back and forth to throw your legs up.',
      why: 'Momentum lifts your legs instead of your abs, and it’s hard on your grip and shoulders.',
      fix: 'Pause in a still hang between reps, and lower slowly so you don’t swing back.',
    },
    {
      id: 'drop',
      label: 'Dropping',
      looks: 'Letting your legs fall back down fast.',
      why: 'You skip the controlled lowering, and the drop starts a swing.',
      fix: 'Lower for a slow 3-count.',
      tempo: [
        ['ecc', 0.6],
        ['pause', 0],
        ['conc', 1],
        ['top', 0.3],
      ],
    },
  ],
};
