import { ankleOver, arms, footAngles, hang, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, guide, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell, post } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, rot, smooth, solve, sstep, type V3 } from '@/lib/formDemo/math';
import { legDirs } from './limbs';

/**
 * Library demos (Phase 2, batch 2): the Barbell Front
 * Squat, Dumbbell Split Squat, Barbell Good Morning and the Single-Leg
 * Dumbbell Calf Raise.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const torsoAngle = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;
const BAR = { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] as [number, number, number][] };

/* ---------- Barbell Front Squat ---------- */

const FS_BALL_X = 10;
const FS_FOOT = 20;
const FS_TOE_OUT = 18;
const FS_MID_X = 3.5;

/** The bar across the front of the shoulders, just under the throat. */
const frontRack = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.u, -4), t.thorax.f, 9.5);

function frontSquatPose(p: number, mode: string): Pose {
  const d = (1 - p) * (mode === 'half' ? 0.5 : 1);
  const drop = mode === 'elbows' ? sstep(0.3, 1, d) : 0;
  const hip: V3 = [mix(-2.5, -15, Math.pow(d, 0.9)) - 6 * drop, mix(STAND_HIP - 0.3, 40, d), 0];
  const build = (lean: number) => trunk({ hip, lean, nod: -0.3 * lean, thoracic: 14 * drop });
  // the bar stays over the middle of the foot (elbows dropping: it drifts forward and the chest follows)
  const lean = solve((l) => frontRack(build(l))[0] - (FS_MID_X + 7 * drop), -10, 70);
  const t = build(lean);
  const bar = frontRack(t);
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = drop > 0 ? [mix(1, 0.4, drop), mix(0.3, -1, drop), 0.3 * k] : [1, 0.3, 0.3 * k];
    return { hand: [bar[0] - 1, bar[1] + 1, k * 23] as V3, elbow, palm: [0, 1, 0] as V3 };
  };
  const foot = (s: Side) => {
    const k = sign(s);
    const f = footAngles(s, 0, FS_TOE_OUT);
    return leg(t, s, { foot: [FS_BALL_X, 0, k * FS_FOOT], ...f, knee: f.dir });
  };
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const frontSquat: Demo = {
  id: 'front-squat',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Sit', conc: 'Stand' },
  muscles: [
    { m: 'quads', act: 0.9 },
    { m: 'glutes', act: 0.62 },
    { m: 'upperTraps', act: 0.35 },
    { m: 'abs', act: 0.4 },
  ],
  pose: (p, mode) => frontSquatPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    const bar = frontRack(P);
    barbell(cv, bar, Z, BAR);
    if (view === 'side') {
      const mid: V3 = [FS_MID_X, 0, 0];
      cv.over.push(guide(cv, mid, [FS_MID_X, 165, 0], mode === 'elbows' && p < 0.4));
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(frontRack(frontSquatPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (mode === 'elbows' && p < 0.35) cv.over.push(warn(cv, P.arms.R.e, 6.5));
      if (p < 0.08 && mode === 'half') cv.over.push(label(cv, P.hip, 'above parallel', { dx: -12, dy: 8, anchor: 'end', bad: true }));
      if (p < 0.08 && mode === 'right') cv.over.push(label(cv, P.arms.R.e, 'elbows high', { dx: 12, dy: -10 }));
    }
  },
  readouts: [
    { label: 'Knee bend', value: kneeAngle, hint: (v) => (v < 90 ? 'at least parallel' : v > 165 ? 'standing' : '') },
    { label: 'Torso from upright', value: torsoAngle, hint: (v, mode) => (mode === 'elbows' && v > 30 ? { text: 'chest dropping', bad: true } : '') },
  ],
  steps: [
    {
      title: 'Rack',
      text: 'Rest the bar on the front of your shoulders in a clean grip or with crossed arms, elbows high.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Sit',
      text: 'Sit straight down between your knees with an upright torso, for 3 seconds, to at least parallel.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1] - 4];
      },
    },
    {
      title: 'Stand',
      text: 'Stand up through your whole foot, driving your elbows up so the bar stays on your shoulders.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'elbows',
      label: 'Elbows dropping',
      looks: 'Your elbows sink as you go down and your chest tips forward.',
      why: 'The bar rolls forward off your shoulders, and the lift turns into a fight to keep it there.',
      fix: 'Drive your elbows up from the first moment of the rep, and on the way up too.',
    },
    {
      id: 'half',
      label: 'Half squats',
      looks: 'You stop well above parallel.',
      why: 'Your quads do their most useful work in the deep half.',
      fix: 'Go lighter and sit down until your thighs are at least parallel.',
    },
  ],
};

/* ---------- Dumbbell Split Squat ---------- */

const FRONT_BALL: V3 = [32, 0, 11];
const REAR_BALL: V3 = [-50, 0, -11];
const REAR_PITCH = 55;

function splitPose(p: number, mode: string): Pose {
  const d = (1 - p) * (mode === 'half' ? 0.45 : 1);
  const hip: V3 = [-9, mix(87, 52, d), 0];
  const t = trunk({ hip, lean: mix(3, 8, d), nod: -2 });
  const cave = mode === 'cave' ? 30 * sstep(0, 0.7, d) : 0;
  const front = footAngles('R', 0, 4);
  const rear = footAngles('L', REAR_PITCH, 0);
  const legs = {
    R: leg(t, 'R', { foot: FRONT_BALL, ...front, knee: rot([1, 0, 0], [0, 1, 0], cave) }),
    L: leg(t, 'L', { foot: REAR_BALL, ...rear, knee: [0.4, -1, 0] }),
  };
  return pose(t, arms(t, hang(t, 'R', 1, 6), hang(t, 'L', 1, 6)), legs);
}

export const splitSquat: Demo = {
  id: 'split-squat',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Drive' },
  muscles: [
    { m: 'quads', act: 0.85 },
    { m: 'glutes', act: 0.75 },
    { m: 'adductors', act: 0.45 },
  ],
  pose: (p, mode) => splitPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-8, 0, 0], 85));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 14, r: 7.5 });
    if (view === 'side') {
      const L = P.legs.R;
      cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), mode === 'half' && p < 0.2, 9));
      if (p < 0.1) cv.over.push(label(cv, P.legs.L.knee, mode === 'half' ? 'knee high off the floor' : 'knee just off the floor', { dx: 6, dy: 14, bad: mode === 'half' }));
    } else if (mode === 'cave' && p < 0.4) cv.over.push(warn(cv, P.legs.R.knee, 6.5));
  },
  readouts: [{ label: 'Front knee', value: kneeAngle, hint: (v) => (v < 100 ? 'bottom' : v > 160 ? 'top' : '') }],
  steps: [
    {
      title: 'Stance',
      text: 'Stand in a long split stance with both feet on the floor, a dumbbell in each hand, the back heel up.',
      at: startOf(T, 'top') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.L.heel);
        return [q[0] - 8, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Drop your back knee straight down for 3 seconds until it nearly touches the floor, torso tall.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.L.knee);
        return [q[0] - 10, q[1] - 6];
      },
    },
    {
      title: 'Drive',
      text: 'Drive back up through your front foot, staying in the stance. Do all the reps, then switch legs: both make one set.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Half reps',
      looks: 'Your back knee stays high above the floor.',
      why: 'The front quad and glute get their stretch at the bottom, which a half rep skips.',
      fix: 'Lower until your back knee nearly touches the floor.',
    },
    {
      id: 'cave',
      label: 'Front knee caving',
      looks: 'Your front knee drifts in past your big toe as you go down.',
      why: 'It twists the knee and moves the work off your glute.',
      fix: 'Keep your front knee in line with your toes; go lighter if it caves.',
    },
  ],
};

/* ---------- Barbell Good Morning ---------- */

const GM_BALL_X = 10;
const GM_FOOT = 16;
/** The bar on the upper back, as for a high-bar squat. */
const backRack = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.u, -3), t.thorax.f, -5.5);

function goodMorningPose(p: number, mode: string): Pose {
  const d = smooth(1 - p);
  const sq = mode === 'squat' ? d : 0;
  const hip: V3 = [mix(-3, -22, d) + 6 * sq, mix(STAND_HIP - 1.5, 86, d) - 22 * sq, 0];
  const t = trunk({ hip, lean: mix(0, 76, d) - 30 * sq, lumbar: mode === 'round' ? 24 * sstep(0.4, 1, d) : 0, nod: mix(-2, -32, d) });
  const bar = backRack(t);
  const spec = (s: Side) => ({ hand: [bar[0], bar[1], sign(s) * 40] as V3, elbow: [-0.5, -1, 0.3 * sign(s)] as V3, palm: [0.3, -1, 0] as V3 });
  const foot = (s: Side) => leg(t, s, { foot: [GM_BALL_X, 0, sign(s) * GM_FOOT], ...footAngles(s, 0, 10), knee: [1, 0, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const goodMorning: Demo = {
  id: 'good-morning',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Bow', conc: 'Stand' },
  muscles: [
    { m: 'hamstrings', act: 0.85 },
    { m: 'glutes', act: 0.7 },
    { m: 'lowerBack', act: 0.72 },
  ],
  pose: (p, mode) => goodMorningPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    barbell(cv, backRack(P), Z, BAR);
    if (view === 'side') {
      const L = P.legs.R;
      cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), mode === 'squat' && p < 0.3, 9));
      if (mode === 'round' && p < 0.3) cv.over.push(warn(cv, P.waist, 8));
      if (p < 0.08 && mode === 'right') cv.over.push(label(cv, backRack(P), 'hips back, back flat', { dy: -16, anchor: 'middle' }));
    }
  },
  readouts: [
    { label: 'Torso from upright', value: torsoAngle, hint: (v) => (v > 65 ? 'near parallel' : v < 10 ? 'standing' : '') },
    { label: 'Knee bend', value: kneeAngle, hint: (v, mode) => (mode === 'squat' && v < 140 ? { text: 'squatting it', bad: true } : '') },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Bar on your upper back as for a squat, feet under your hips, knees softly bent. Start light.',
      at: startOf(T, 'top') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(backRack(P));
        return [q[0] - 12, q[1] - 6];
      },
    },
    {
      title: 'Bow',
      text: 'Push your hips back and bow forward with a flat back for 3 seconds, until your torso nears parallel or your hamstrings stop you.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 12, q[1] - 6];
      },
    },
    {
      title: 'Stand',
      text: 'Drive your hips forward to stand tall, keeping the knee bend the same.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] + 10, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'round',
      label: 'Back rounding',
      looks: 'Your lower back rounds as you bow forward.',
      why: 'The load moves from your hamstrings to your spine.',
      fix: 'Stop the bow where your back starts to round, and use less weight.',
    },
    {
      id: 'squat',
      label: 'Squatting it',
      looks: 'Your knees bend more and more and your hips sink as you go down.',
      why: 'Bent knees take the stretch off your hamstrings, which this lift is for.',
      fix: 'Set a soft knee bend at the start and keep it; only your hips move.',
    },
  ],
};

/* ---------- Single-Leg Dumbbell Calf Raise ---------- */

const STEP_Y = 12;
const SL_FOOT: V3 = [0, STEP_Y, 9];
const SL_TEMPO: Tempo = [
  ['ecc', 2],
  ['pause', 1],
  ['conc', 1],
  ['top', 1],
];

function calfPose(p: number, mode: string): Pose {
  const pitch = mix(mode === 'short' ? -2 : -22, 26, smooth(p));
  const f = footAngles('R', pitch, 0);
  const ankle = ankleOver(SL_FOOT, f.dir, f.up);
  const legLen = 2 * 43 * Math.sin((178 / 2) * DEG) - 0.4;
  const hip: V3 = [ankle[0] - 1, ankle[1] + Math.sqrt(legLen * legLen - 0.5), 0];
  const t = trunk({ hip, lean: 3, nod: -2 });
  const legs = {
    R: leg(t, 'R', { foot: SL_FOOT, dir: f.dir, up: f.up, knee: [1, 0, 0] }),
    L: leg(t, 'L', legDirs(t, 'L', [0.15, -1, -0.03], [-1, -0.55, 0])),
  };
  const rail = (t: Trunk): V3 => madd(madd(t.shoulder.L, t.thorax.f, 30), t.thorax.u, -18);
  const left = { hand: rail(t), elbow: [-0.3, -1, -0.4] as V3, palm: [0, -1, 0] as V3 };
  return pose(t, arms(t, hang(t, 'R', 1, 5), left), legs);
}

const footPitch = (P: Pose) => Math.asin(Math.max(-1, Math.min(1, -P.legs.R.dir[1]))) / DEG;

export const singleLegCalfRaise: Demo = {
  id: 'single-leg-calf-raise',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: SL_TEMPO,
  words: { ecc: 'Lower', conc: 'Rise', pause: 'Stretch', top: 'Squeeze' },
  muscles: [
    { m: 'gastrocnemius', act: 0.92 },
    { m: 'soleus', act: 0.65 },
  ],
  pose: (p, mode) => calfPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 70));
    // the ball of the foot on the step's back edge, the heel off it
    cv.push(-30, path('fd-pad', box(cv, [9, STEP_Y / 2, 9], [1, 0, 0], [0, 1, 0], Z, 26, STEP_Y, 30)));
    const h = P.arms.L.h;
    post(cv, [h[0], 0, h[2]], [h[0], h[1] + 2, h[2]], 4, 'fd-eq2', cv.depth(h) - 4);
    dumbbell(cv, P.arms.R.h, [1, 0, 0], { half: 14, r: 7.5 });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 12; i++) pts.push(calfPose(i / 12, mode).legs.R.heel);
      cv.over.push(track(cv, pts));
      if (p < 0.08) cv.over.push(label(cv, P.legs.R.toe, mode === 'short' ? 'heel barely below the step' : 'heel well below the step', { dx: 8, dy: 6, bad: mode === 'short' }));
      if (p > 0.92) cv.over.push(label(cv, P.legs.R.toe, 'high on the toes', { dx: 8, dy: 4 }));
    }
  },
  readouts: [{ label: 'Foot angle', value: footPitch, hint: (v) => (v < -15 ? 'deep stretch' : v > 20 ? 'high on the toes' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Stand on one foot on a step, a dumbbell in the same hand and the other hand on a rail. Hook your free foot behind.',
      at: startOf(SL_TEMPO, 'top') + 0.5,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.L.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Stretch',
      text: 'Lower your heel as far as it goes and pause there.',
      at: startOf(SL_TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.heel);
        return [q[0] - 10, q[1] + 8];
      },
    },
    {
      title: 'Rise',
      text: 'Rise as high onto the ball of your foot as you can and hold the squeeze. Both legs make one set.',
      at: startOf(SL_TEMPO, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your heel stops level with the step.',
      why: 'The calves grow well from the stretched position, which this skips.',
      fix: 'Let your heel sink as low as it goes and pause there before rising.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Fast, springy reps with no pause at the bottom or the top.',
      why: 'The tendon’s spring does the work instead of the muscle.',
      fix: 'Pause a second in the stretch and a second at the top.',
      tempo: [
        ['ecc', 0.5],
        ['pause', 0],
        ['conc', 0.5],
        ['top', 0],
      ],
    },
  ],
};
