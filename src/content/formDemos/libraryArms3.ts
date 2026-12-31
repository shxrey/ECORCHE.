import { arms, footAngles, leg, pose, SIDES, sign, swingPose, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, disc, floor, label, path, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { dumbbell, post, rod } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, neg, norm, rot, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, toward } from './limbs';
import { elbowPole, handsBy, rearm, releg } from './redraw';

/**
 * Library demos (Phase 2, batch 3): the Spider Curl,
 * Concentration Curl, Dumbbell Kickback and the Ab Wheel Rollout.
 */

const Z: V3 = [0, 0, 1];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const CURL_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.6],
];
/** Forearm from the upper arm, the elbow bent to `bend`°: about +z, so down turns forward. */
const forearm = (ua: V3, bend: number): V3 => rot(norm(ua), Z, 180 - bend);

/* ---------- Spider Curl ---------- */

const SP_HIP: V3 = [-16, 74, 0];
const SP_LEAN = 48;

function spiderTrunk(): Trunk {
  return trunk({ hip: SP_HIP, lean: SP_LEAN, nod: -12 });
}

function spiderPose(p: number, mode: string): Pose {
  const t = spiderTrunk();
  const q = smooth(p);
  const bend = mix(mode === 'short' ? 120 : 172, 40, q);
  const spec = (s: Side) => {
    const k = sign(s);
    // the upper arms hang straight down off the end of the pad (or swing forward, for the mistake)
    const ua = rot(norm([0, -1, 0.05 * k]), Z, mode === 'elbow' ? 40 * q : 0);
    return armDirs(t, s, ua, forearm(ua, bend));
  };
  const legOf = (s: Side) => leg(t, s, { foot: [-54, 0, sign(s) * 14], ...footAngles(s, 30, 4), knee: [1, 0, 0.05 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const spiderCurl: Demo = {
  id: 'spider-curl',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'biceps', act: 0.92 },
    { m: 'brachialis', act: 0.6 },
  ],
  pose: (p, mode) => spiderPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 85));
    const b = spiderTrunk().thorax;
    // the pad ends just under the armpits, so the arms hang over its top
    const pad = madd(madd(SP_HIP, b.u, 13), b.f, 15);
    cv.push(-30, path('fd-pad', box(cv, pad, b.f, b.u, Z, 6.5, 58, 30)));
    const under = madd(madd(pad, b.f, 4), b.u, -8);
    post(cv, [under[0], 0, 0], under, 6, 'fd-eq2', -40);
    cv.push(-41, path('fd-eq2', box(cv, [under[0], 2, 0], [1, 0, 0], [0, 1, 0], Z, 60, 4, 30)));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 14, r: 7.5 });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'short' && p < 0.2, 7));
      if (mode === 'elbow' && p > 0.4) cv.over.push(warn(cv, A.e, 6));
      if (p < 0.1) cv.over.push(label(cv, A.e, mode === 'short' ? 'arms still bent' : 'upper arms vertical', { dx: 12, dy: 2, bad: mode === 'short' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arms straight' : v < 60 ? 'top' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie chest-down on an incline bench with a dumbbell in each hand, arms hanging straight down.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 8];
      },
    },
    {
      title: 'Curl',
      text: 'Curl the weights up with your upper arms staying vertical, and squeeze hard at the top.',
      at: startOf(CURL_TEMPO, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower slowly, for 3 seconds, to straight arms.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'elbow',
      label: 'Elbows swinging forward',
      looks: 'Your upper arms swing forward as the weights come up.',
      why: 'The front delts join in and the hard part at the top goes away.',
      fix: 'Keep your upper arms hanging straight down; only your forearms move.',
    },
    {
      id: 'short',
      label: 'No full stretch',
      looks: 'Your arms never straighten at the bottom.',
      why: 'You skip the bottom of the curl, where the biceps lengthen.',
      fix: 'Lower until your arms are straight before each rep.',
    },
  ],
};

/* ---------- Concentration Curl ---------- */

const CC_HIP: V3 = [0, 52, 0];

function concentrationPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const lift = mode === 'lift' ? q : 0;
  const t = trunk({ hip: CC_HIP, lean: 36 - 16 * lift, nod: -10, turn: 6 });
  const legsOf = {
    R: leg(t, 'R', { foot: [44, 0, 30], ...footAngles('R', 0, 22), knee: [1, 0.2, 0.5] }),
    L: leg(t, 'L', { foot: [44, 0, -30], ...footAngles('L', 0, 22), knee: [1, 0.2, -0.5] }),
  };
  const bend = mix(mode === 'short' ? 120 : 170, 36, q);
  // the working upper arm hangs down, its elbow against the inside of the right thigh
  const ua = rot(norm([0.18, -1, -0.12]), Z, 30 * lift);
  const right = armDirs(t, 'R', ua, forearm(ua, bend), { palm: rot(forearm(ua, bend), Z, 90) });
  // the free hand rests on the left thigh
  const left = { hand: madd(legsOf.L.knee, [-14, 1, 0], 1) as V3, elbow: [-0.2, -0.3, -1] as V3, palm: [0, -1, 0] as V3 };
  return pose(t, arms(t, right, left), legsOf);
}

/** The lifter leans a little lower and the knee comes in, so the elbow rests on the thigh; the foot stays put. */
function concentrationDrawn(p: number, mode: string): Pose {
  const P = concentrationPose(p, mode);
  const { R, L } = P.legs;
  const Q = swingPose(P, P.hip, Z, -5);
  const { knee, ant } = swingPose(P, R.hip, norm(sub(R.hip, R.ankle)), 16).legs.R;
  const free = P.arms.L;
  const met = rearm({ ...Q, legs: { R: { ...R, knee, ant }, L } }, 'L', { hand: free.h, elbow: elbowPole(free), palm: free.palm });
  // the dumbbell hangs clear of the shin
  const clear = sstep(60, 34, Q.arms.R.h[1]);
  return handsBy(met, [1.5 * clear, 0, -2.5 * clear], ['R']);
}

export const concentrationCurl: Demo = {
  id: 'concentration-curl',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'biceps', act: 0.92 },
    { m: 'brachialis', act: 0.62 },
  ],
  pose: (p, mode) => concentrationPose(p, mode),
  drawn: concentrationDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 80));
    cv.push(-40, path('fd-pad', box(cv, [-2, CC_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 34, 6.5, 70)));
    for (const z of [-28, 28]) post(cv, [-2, 0, z], [-2, CC_HIP[1] - 12, z], 6);
    dumbbell(cv, P.arms.R.h, Z, { half: 14, r: 7.5 });
    const A = P.arms.R;
    if (view === 'front') {
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'short' && p < 0.2, 7));
      if (mode === 'lift' && p > 0.5) cv.over.push(warn(cv, A.e, 6));
    } else if (p < 0.1) cv.over.push(label(cv, A.e, 'elbow on the inner thigh', { dx: 10, dy: 10 }));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arm straight' : v < 55 ? 'top' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Sit with your feet wide and brace the back of your elbow against the inside of your thigh, arm straight.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 4];
      },
    },
    {
      title: 'Curl',
      text: 'Curl the dumbbell toward your shoulder, turning your pinky up, and squeeze.',
      at: startOf(CURL_TEMPO, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to a straight arm. Do all the reps, then switch arms: both make one set.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'lift',
      label: 'Elbow lifting off',
      looks: 'Your torso rises and the elbow leaves your thigh as you curl.',
      why: 'The shoulder and back start lifting, which the brace is there to stop.',
      fix: 'Keep the elbow pinned to your thigh and your torso still.',
    },
    {
      id: 'short',
      label: 'No full stretch',
      looks: 'Your arm never straightens at the bottom.',
      why: 'You skip the bottom of the curl, where the biceps lengthen.',
      fix: 'Lower all the way to a straight arm before the next rep.',
    },
  ],
};

/* ---------- Dumbbell Kickback ---------- */

const KB_HIP: V3 = [-8, 91, 0];
const BENCH_Y = 44;

function kickbackPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const t = trunk({ hip: KB_HIP, lean: 80, nod: -22 });
  const F = t.thorax;
  // the upper arm pinned along the side, parallel to the floor (dropping, for the mistake)
  const along = neg(F.u);
  const ua = mode === 'drop' ? toward(along, [0, -1, 0], 0.55 * (1 - q)) : toward(along, [0, -1, 0], 0.08);
  const bend = mix(90, mode === 'short' ? 135 : 176, q);
  const right = armDirs(t, 'R', [ua[0], ua[1], ua[2] + 0.12], forearm(ua, bend), { palm: [0, 0, -1] });
  const left = { hand: [44, BENCH_Y + 3, -14] as V3, elbow: [-0.3, 0, -1] as V3, palm: [0, -1, 0] as V3 };
  const legs = {
    R: leg(t, 'R', { foot: [6, 0, 24], ...footAngles('R', 0, 10), knee: [1, 0, 0.3] }),
    L: leg(t, 'L', { ankle: [-50, BENCH_Y + 8, -10], dir: norm([-0.3, -1, 0]), up: [-1, 0.3, 0], knee: [0, -1, 0] }),
  };
  return pose(t, arms(t, right, left), legs);
}

export const dumbbellKickback: Demo = {
  id: 'dumbbell-kickback',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Extend', top: 'Squeeze' },
  muscles: [
    { m: 'tricepsLateral', act: 0.82 },
    { m: 'tricepsLong', act: 0.78 },
  ],
  pose: (p, mode) => kickbackPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    cv.push(-35, path('fd-pad', box(cv, [0, BENCH_Y - 3.5, -12], [1, 0, 0], [0, 1, 0], Z, 112, 6.5, 28)));
    for (const x of [-46, 46]) cv.push(-36, path('fd-eq2', box(cv, [x, (BENCH_Y - 7) / 2, -12], [1, 0, 0], [0, 1, 0], Z, 5, BENCH_Y - 7, 22)));
    const A = P.arms.R;
    // neutral grip: the handle at right angles to the forearm, so it hangs front-to-back and ends up vertical
    dumbbell(cv, A.h, rot(norm(sub(A.h, A.e)), Z, 90), { half: 14, r: 7.5 });
    if (view === 'side') {
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'short' && p > 0.8, 7));
      if (mode === 'drop' && p < 0.4) cv.over.push(warn(cv, A.e, 6));
      if (p > 0.92) cv.over.push(label(cv, A.h, mode === 'short' ? 'elbow still bent' : 'in line with the torso', { dx: 8, dy: 22, bad: mode === 'short' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 168 ? 'straight: squeeze' : v < 100 ? 'start: 90°' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Hinge with one hand and knee on a bench, the upper arm of your working side pinned against your side, parallel to the floor.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 4, q[1] - 12];
      },
    },
    {
      title: 'Extend',
      text: 'Straighten your elbow until the arm is in line with your torso, and squeeze.',
      at: startOf(CURL_TEMPO, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds back to 90°. Do all the reps, then switch arms: both make one set.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'drop',
      label: 'Upper arm dropping',
      looks: 'Your upper arm swings down toward the floor between reps.',
      why: 'The shoulder swings the weight up, and the triceps work over a shorter range.',
      fix: 'Pin your upper arm to your side, parallel to the floor; only your forearm moves.',
    },
    {
      id: 'short',
      label: 'Not straightening',
      looks: 'Your elbow stays bent at the top.',
      why: 'The triceps work hardest in the last part of the extension.',
      fix: 'Go lighter and straighten your arm fully before lowering.',
    },
  ],
};

/* ---------- Ab Wheel Rollout ---------- */

const KNEE_Y = 7;
const WHEEL_R = 9;

function rolloutPose(p: number, mode: string): Pose {
  // p = 0 stretched out in front, p = 1 back over the knees
  const d = smooth(1 - p) * (mode === 'short' ? 0.55 : 1);
  const thighDeg = mix(18, 60, d);
  const hip: V3 = [43 * Math.sin(thighDeg * DEG), KNEE_Y + 43 * Math.cos(thighDeg * DEG), 0];
  const sag = mode === 'sag' ? smooth(Math.max(0, (d - 0.5) / 0.5)) : 0;
  const t = trunk({ hip, lean: mix(58, 96, d), lumbar: mix(16, 0, d) - 22 * sag, nod: -18 });
  const sh = t.shoulder.R;
  const dy = sh[1] - WHEEL_R;
  const ahead = Math.sqrt(Math.max(0, 60.5 * 60.5 - dy * dy - 64));
  const wheel: V3 = [sh[0] + ahead, WHEEL_R, 0];
  const spec = (s: Side) => ({ hand: [wheel[0], wheel[1], sign(s) * 10] as V3, elbow: [-0.3, -1, 0.3 * sign(s)] as V3, palm: [-0.5, -1, 0] as V3 });
  const legOf = (s: Side) => leg(t, s, { ankle: [-43, 8, sign(s) * 9], dir: norm([-0.2, -1, 0]), up: [-1, 0.2, 0], knee: [0.2, -1, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

const hipOpen = (P: Pose) => angleAt(P.neck, P.hip, P.legs.R.knee);

/** The feet lying on the floor, not through it. */
function rolloutDrawn(p: number, mode: string): Pose {
  const P = rolloutPose(p, mode);
  const lie = (Q: Pose, s: Side) => releg(Q, s, { ankle: P.legs[s].ankle, dir: [-0.85, -0.527, 0], up: [0.527, -0.85, 0] });
  return lie(lie(P, 'R'), 'L');
}

export const abWheelRollout: Demo = {
  id: 'ab-wheel-rollout',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Roll out', conc: 'Pull back' },
  muscles: [
    { m: 'abs', act: 0.92 },
    { m: 'lowerAbs', act: 0.65 },
    { m: 'obliques', act: 0.45 },
    { m: 'lats', act: 0.45 },
  ],
  pose: (p, mode) => rolloutPose(p, mode),
  drawn: rolloutDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 95));
    const w: V3 = [P.arms.R.h[0], WHEEL_R, 0];
    cv.push(cv.depth(w), path('fd-plate', disc(cv, w, Z, WHEEL_R, 6)));
    rod(cv, madd(w, Z, -12), madd(w, Z, 12), 1.6, cv.depth(w) - 1);
    if (view === 'side') {
      if (mode === 'sag' && p < 0.3) cv.over.push(warn(cv, P.waist, 8));
      if (p < 0.06) cv.over.push(label(cv, P.waist, mode === 'short' ? 'barely out' : mode === 'sag' ? 'back sagging' : 'back flat, abs braced', { dy: -32, anchor: 'middle', bad: mode !== 'right' }));
    }
  },
  readouts: [{ label: 'Hips open', value: hipOpen, hint: (v, mode) => (mode === 'sag' && v > 148 ? { text: 'lower back sagging', bad: true } : v > 140 ? 'stretched out' : v < 133 ? 'back over the knees' : '') }],
  steps: [
    {
      title: 'Kneel',
      text: 'Kneel holding the ab wheel under your shoulders. Brace and tuck your pelvis slightly.',
      at: startOf(PROGRAM_TEMPO, 'top') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Roll out',
      text: 'Roll forward for 3 seconds as far as you can without your lower back sagging.',
      at: 2.8,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 12];
      },
    },
    {
      title: 'Pull back',
      text: 'Pull the wheel back toward your knees with your abs. Progress to longer rolls, then standing.',
      at: 4.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0], q[1] + 12];
      },
    },
  ],
  mistakes: [
    {
      id: 'sag',
      label: 'Back sagging',
      looks: 'At the far end your hips drop and your lower back arches.',
      why: 'The abs let go and the lower back takes the load.',
      fix: 'Roll out only as far as you can keep your back flat and your pelvis tucked.',
    },
    {
      id: 'short',
      label: 'Barely rolling out',
      looks: 'The wheel only travels a short way before you pull back.',
      why: 'The abs work hardest when the body is long; a short roll stays easy.',
      fix: 'Roll a little further each week while your back stays flat.',
    },
  ],
};
