import { arms, footAngles, hang, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, capsule, floor, label, path, track, warn, wbox } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell, post, rod } from '@/lib/formDemo/kit';
import { add, angleAt, dist, madd, mix, mix3, mul, norm, rot, smooth, solve, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, legDirs } from './limbs';
import { releg } from './redraw';

/**
 * Library demos (Phase 2, batch 1): the Hack Squat, Bulgarian
 * Split Squat, Seated and Lying Leg Curls, and the Barbell Hip Thrust.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const kneeRead = { label: 'Knee bend', value: kneeAngle };

/* ---------- Hack Squat ---------- */

const HACK_LEAN = -40;
const HACK_TOP: V3 = [0, 92, 0];
const HACK_ANKLE_X = 28;
const HACK_FEET = 16;

function hackPose(p: number, mode: string): Pose {
  const d = 1 - p;
  const k = mix(165, mode === 'half' ? 122 : 72, smooth(d));
  const want = 2 * 43 * Math.sin(((k / 2) * Math.PI) / 180);
  const ref = trunk({ hip: HACK_TOP, lean: HACK_LEAN });
  const D = mul(ref.thorax.u, -1);
  const ankle: V3 = [HACK_ANKLE_X, 12, HACK_FEET];
  const s = solve((x) => dist(add(madd(HACK_TOP, D, x), [0, 0, 9]), ankle) - want, -20, 78);
  const t = trunk({ hip: madd(HACK_TOP, D, s), lean: HACK_LEAN, nod: 12 });
  const F = t.thorax;
  const cave = mode === 'cave' ? 30 * Math.sin(Math.PI * Math.min(1, d * 1.1)) : 0;
  const legOf = (side: Side) => {
    const kk = sign(side);
    const toes = footAngles(side, 0, 12).dir;
    return leg(t, side, { ankle: [HACK_ANKLE_X, 12, kk * HACK_FEET], ...footAngles(side, 0, 12), knee: rot(toes, [0, 1, 0], kk * cave) });
  };
  const handSpec = (side: Side) => {
    const kk = sign(side);
    return { hand: madd(madd(madd(t.shoulder[side], F.f, 5), F.u, 9), F.r, kk * 6), elbow: add(mul(F.u, -1), mul(F.r, 0.4 * kk)), palm: mul(F.u, -1) };
  };
  return pose(t, arms(t, handSpec('R'), handSpec('L')), { R: legOf('R'), L: legOf('L') });
}

export const hackSquat: Demo = {
  id: 'hack-squat',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Drive' },
  muscles: [
    { m: 'quads', act: 0.92 },
    { m: 'glutes', act: 0.6 },
    { m: 'adductors', act: 0.45 },
  ],
  pose: (p, mode) => hackPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 90));
    const F = P.thorax;
    const padC = madd(madd(P.waist, F.u, 10), F.f, -9);
    cv.push(-30, path('fd-pad', box(cv, padC, F.f, F.u, Z, 7, 70, 36)));
    for (const s of SIDES) {
      const sp = madd(madd(P.shoulder[s], F.u, 4), F.f, -2);
      cv.push(-29, path('fd-pad', box(cv, sp, F.f, F.u, Z, 8, 9, 12)));
    }
    const ref = trunk({ hip: HACK_TOP, lean: HACK_LEAN });
    const D = mul(ref.thorax.u, -1);
    for (const k of [-1, 1]) post(cv, add(madd(HACK_TOP, D, -40), [-14, 20, k * 30]), add(madd(HACK_TOP, D, 90), [-14, 20, k * 30]), 5, 'fd-eq2', -70);
    cv.push(-20, path('fd-pad', box(cv, [HACK_ANKLE_X + 4, 2, 0], norm([1, 0.25, 0]), norm([-0.25, 1, 0]), Z, 52, 4, 70)));
    if (view === 'side') {
      const L = P.legs.R;
      cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), mode === 'half' && p < 0.2, 9));
      if (mode === 'half' && p < 0.2) cv.over.push(label(cv, L.knee, 'stopped high', { dx: 10, dy: -6, bad: true }));
    } else if (mode === 'cave' && p < 0.6) for (const s of SIDES) cv.over.push(warn(cv, P.legs[s].knee, 6));
  },
  readouts: [{ ...kneeRead, hint: (v) => (v < 90 ? 'deep: quads stretched' : v > 160 ? 'top' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Back flat on the pad, shoulders under the pads, feet shoulder width in the middle of the platform. Release the safeties.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 10];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds, knees travelling forward over your toes, until your thighs are past parallel. Hold for a second.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1] - 8];
      },
    },
    {
      title: 'Drive',
      text: 'Drive the platform away through your whole foot and stop just short of locking your knees.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] + 12, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Half reps',
      looks: 'You stop when your knees are only bent to about a right angle.',
      why: 'The quads grow best near the stretched bottom, which half reps never reach.',
      fix: 'Take weight off and lower until your thighs pass parallel.',
    },
    {
      id: 'cave',
      label: 'Knees caving in',
      looks: 'Your knees fall in toward each other as you drive up.',
      why: 'It twists the knees under load and shifts work off the quads.',
      fix: 'Push your knees out over your toes the whole way up.',
    },
  ],
};

/* ---------- Bulgarian Split Squat ---------- */

const BENCH_Y = 45;

function splitPose(p: number, mode: string): Pose {
  const d = (mode === 'half' ? 0.5 : 1) * (1 - p);
  const q = smooth(d);
  const t = trunk({ hip: [mix(-2, -8, q), mix(86, 50, q), 0], lean: mix(5, 18, q), nod: -0.4 * mix(5, 18, q) });
  const frontX = mode === 'close' ? 18 : 28;
  const R = leg(t, 'R', { ankle: [frontX, 8, 12], ...footAngles('R', 0, 6), knee: [1, 0.2, 0.05] });
  const L = leg(t, 'L', { ankle: [-58, BENCH_Y + 5, -12], dir: [-1, -0.15, 0], up: [-0.15, -1, 0], knee: [0.3, -1, 0] });
  return pose(t, arms(t, hang(t, 'R', 2, 4), hang(t, 'L', 2, 4)), { R, L });
}

export const bulgarianSplitSquat: Demo = {
  id: 'bulgarian-split-squat',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  words: { ecc: 'Lower', conc: 'Stand' },
  muscles: [
    { m: 'quads', act: 0.86, side: 'R' },
    { m: 'glutes', act: 0.78, side: 'R' },
    { m: 'adductors', act: 0.5, side: 'R' },
    { m: 'rectusFemoris', act: 0.35, side: 'L' },
  ],
  pose: (p, mode) => splitPose(p, mode),
  // the top of the back foot lies on the bench
  drawn(p, mode) {
    const P = splitPose(p, mode);
    return releg(P, 'L', { ankle: add(P.legs.L.ankle, [0, 2, 0]), dir: [-1, -0.45, 0], up: [0.45, -1, 0] });
  },
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-15, 0, 0], 95));
    cv.push(-30, path('fd-pad', wbox(cv, [-72, BENCH_Y - 3.5, 0], 50, 7, 28)));
    post(cv, [-72, 0, 0], [-72, BENCH_Y - 7, 0], 7);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 14, r: 8 });
    const L = P.legs.R;
    cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), false, 9));
    if (mode === 'close' && p < 0.3) cv.over.push(warn(cv, L.knee, 7));
    if (mode === 'half' && p < 0.2) cv.over.push(label(cv, P.legs.L.knee, 'back knee far off the floor', { dx: 8, dy: 10, bad: true }));
  },
  readouts: [{ ...kneeRead, label: 'Front knee', hint: (v) => (v < 95 ? 'bottom' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Stand a long stride in front of a bench and rest the top of your back foot on it. Dumbbells at your sides.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 10];
      },
    },
    {
      title: 'Lower',
      text: 'Lower straight down for 3 seconds, leaning slightly forward, until your back knee is just above the floor.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.L.knee);
        return [q[0] - 8, q[1] + 10];
      },
    },
    {
      title: 'Stand',
      text: 'Drive up through your front foot. Your back leg is only for balance. Do every rep on one side, then switch.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 12, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'close',
      label: 'Stance too short',
      looks: 'Your front foot is close to the bench, so your front knee shoots far forward and your heel wants to lift.',
      why: 'It piles the load onto the front of the knee and makes balance hard.',
      fix: 'Step your front foot out until your shin stays fairly upright at the bottom.',
    },
    {
      id: 'half',
      label: 'Too shallow',
      looks: 'You dip a little and stand back up.',
      why: 'The glutes and quads of the front leg work hardest in the deep half of the rep.',
      fix: 'Lower until your back knee nearly touches the floor.',
    },
  ],
};

/* ---------- Seated and Lying Leg Curls ---------- */

const shinAt = (thigh: V3, k: number): V3 => rot(norm(thigh), Z, -(180 - k));

function seatedCurlPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const k = mix(mode === 'short' ? 125 : 166, 58, q);
  const t = trunk({ hip: [0, 55, 0], lean: mode === 'upright' ? -12 : 16, nod: mode === 'upright' ? 6 : -8 });
  const legOf = (s: Side) => {
    const thigh: V3 = [1, 0.04, 0.06 * sign(s)];
    return leg(t, s, legDirs(t, s, thigh, shinAt(thigh, k)));
  };
  const hand = (s: Side) => armDirs(t, s, add(mul(t.thorax.u, -1), mul(t.thorax.f, 0.35)), [1, -0.2, 0.15 * sign(s)], { palm: [0, 0, -sign(s)] });
  return pose(t, arms(t, hand('R'), hand('L')), { R: legOf('R'), L: legOf('L') });
}

export const seatedLegCurl: Demo = {
  id: 'seated-leg-curl',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: [
    ['ecc', 3],
    ['pause', 1],
    ['conc', 1],
    ['top', 0.5],
  ],
  words: { ecc: 'Return', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'hamstrings', act: 0.92 },
    { m: 'gastrocnemius', act: 0.35 },
  ],
  pose: (p, mode) => seatedCurlPose(p, mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [20, 0, 0], 80));
    cv.push(-40, path('fd-pad', wbox(cv, [14, 49, 0], 50, 6.5, 36)));
    const back = trunk({ hip: [0, 55, 0], lean: mode === 'upright' ? -12 : 16 }).pelvis;
    cv.push(-41, path('fd-pad', box(cv, madd(madd([0, 55, 0], back.u, 30), back.f, -13), back.f, back.u, Z, 6.5, 58, 34)));
    post(cv, [10, 2, 0], [10, 44, 0], 7, 'fd-eq2', -60);
    const L = P.legs.R;
    const thighPad = madd(mix3(L.hip, L.knee, 0.65), [0, 1, 0], 10);
    cv.push(-5, path('fd-pad', box(cv, thighPad, [1, 0, 0], [0, 1, 0], Z, 14, 8, 40)));
    const shin = norm(sub(L.ankle, L.knee));
    const back2 = mul(rot(shin, Z, 90), -1);
    const roller = madd(madd(L.ankle, back2, 6), shin, -4);
    cv.push(cv.depth(roller) - 4, path('fd-pad', capsule(cv, madd(roller, Z, -20), 5, madd(roller, Z, 20), 5)));
    rod(cv, L.knee, roller, 2, cv.depth(roller) - 6);
    cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), mode === 'short' && p < 0.2, 9));
    if (mode === 'upright' && p < 0.3) cv.over.push(label(cv, P.head, 'sitting back: less stretch', { dx: 10, dy: -6, bad: true }));
    if (mode === 'right' && p < 0.2) cv.over.push(label(cv, P.head, 'leaning forward', { dx: 10, dy: -6 }));
  },
  readouts: [{ ...kneeRead, hint: (v) => (v > 155 ? 'hamstrings stretched' : v < 70 ? 'full curl' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Knees in line with the machine’s pivot, the pad just above your heels, the thigh pad snug. Lean your chest forward and hold the handles.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 4, q[1] - 16];
      },
    },
    {
      title: 'Curl',
      text: 'Curl your heels down and back under the seat as far as you can and squeeze for a moment.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] + 10, q[1] + 4];
      },
    },
    {
      title: 'Return',
      text: 'Let your legs come back up for 3 seconds until they’re almost straight, and feel the stretch behind your knees.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 6, q[1] - 12];
      },
    },
  ],
  mistakes: [
    {
      id: 'upright',
      label: 'Leaning back',
      looks: 'Sitting back against the pad with your hips open.',
      why: 'Leaning forward bends your hips and lengthens the hamstrings, which made the seated curl grow them more than the lying one in a 2021 study.',
      fix: 'Lean your chest forward over your thighs for every rep.',
    },
    {
      id: 'short',
      label: 'Cutting the stretch',
      looks: 'Your legs never get close to straight at the top of each rep.',
      why: 'You skip the most stretched part of the curl.',
      fix: 'Let your legs come up until they’re almost straight before the next curl.',
    },
  ],
};

function lyingCurlPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const k = mix(mode === 'short' ? 125 : 168, 62, q);
  const lift = mode === 'hips' ? 6 * Math.sin(Math.PI * Math.min(1, q * 1.1)) : 0;
  const t = trunk({ hip: [0, 64 + lift, 0], lean: 88 - lift * 0.8, nod: -40 });
  const legOf = (s: Side) => {
    const thigh: V3 = rot([-1, 0, 0.06 * sign(s)], Z, lift * 1.2);
    return leg(t, s, legDirs(t, s, thigh, shinAt(thigh, k)));
  };
  const hand = (s: Side) => armDirs(t, s, [0.25, -1, 0.35 * sign(s)], [1, 0.15, -0.1 * sign(s)], { palm: [0, -1, 0] });
  return pose(t, arms(t, hand('R'), hand('L')), { R: legOf('R'), L: legOf('L') });
}

export const lyingLegCurl: Demo = {
  id: 'lying-leg-curl',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: [
    ['ecc', 3],
    ['pause', 1],
    ['conc', 1],
    ['top', 0.5],
  ],
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'hamstrings', act: 0.9 },
    { m: 'gastrocnemius', act: 0.4 },
  ],
  pose: (p, mode) => lyingCurlPose(p, mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 95));
    cv.push(-40, path('fd-pad', wbox(cv, [5, 52.5, 0], 120, 7, 34)));
    post(cv, [30, 0, 0], [30, 49, 0], 7, 'fd-eq2', -60);
    post(cv, [-40, 0, 0], [-40, 49, 0], 7, 'fd-eq2', -60);
    const L = P.legs.R;
    const shin = norm(sub(L.ankle, L.knee));
    const back2 = mul(rot(shin, Z, 90), -1);
    const roller = madd(madd(L.ankle, back2, 6), shin, -4);
    cv.push(cv.depth(roller) - 4, path('fd-pad', capsule(cv, madd(roller, Z, -20), 5, madd(roller, Z, 20), 5)));
    rod(cv, [L.knee[0], 56, L.knee[2]], roller, 2, cv.depth(roller) - 6);
    cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), false, 9));
    if (mode === 'hips' && p > 0.3) cv.over.push(warn(cv, P.hip, 8));
  },
  readouts: [{ ...kneeRead, hint: (v) => (v > 155 ? 'legs long' : v < 75 ? 'full curl' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie face down with your knees just off the end of the pad and the roller just above your heels. Hold the handles.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Curl',
      text: 'Curl your heels toward your glutes, keeping your hips pressed into the pad, and squeeze.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] - 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until your legs are almost straight.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0], q[1] + 12];
      },
    },
  ],
  mistakes: [
    {
      id: 'hips',
      label: 'Hips lifting',
      looks: 'Your hips rise off the pad as you curl.',
      why: 'It shortens the hamstrings at the hip, so they work through less of their length, and it strains the lower back.',
      fix: 'Press your hips into the pad and use a weight you can curl without them lifting.',
    },
    {
      id: 'short',
      label: 'Short range',
      looks: 'Your legs never straighten between reps.',
      why: 'You skip the stretched part of the curl.',
      fix: 'Lower all the way until your legs are almost straight.',
    },
  ],
};

/* ---------- Barbell Hip Thrust ---------- */

const EDGE: V3 = [-44, 42, 0];
const HT_TEMPO: Tempo = [
  ['ecc', 2],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 1],
];

const upperBack = (t: Trunk): V3 => madd(madd(t.waist, t.thorax.u, 20), t.thorax.f, -11);

function hipThrustTrunk(p: number, mode: string): Trunk {
  const q = smooth(p);
  const lean = mix(-52, mode === 'half' ? -74 : -90, q);
  const lumbar = mode === 'arch' ? -22 * q : 0;
  const make = (hip: V3) => trunk({ hip, lean, lumbar, nod: mix(30, 52, q) - lumbar });
  const probe = make([0, 0, 0]);
  return make(sub(EDGE, sub(upperBack(probe), probe.hip)));
}

function hipThrustPose(p: number, mode: string): Pose {
  const t = hipThrustTrunk(p, mode);
  const bar = madd(madd(t.hip, t.pelvis.f, 14), t.pelvis.u, 3);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [bar[0], bar[1], k * 30] as V3, elbow: add(mul(t.thorax.r, k), mul(t.thorax.f, 0.3)), palm: mul(t.pelvis.f, -1) };
  };
  const legOf = (s: Side) => leg(t, s, { ankle: [40, 8, sign(s) * 20], ...footAngles(s, 0, 10), knee: [0.3, 1, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

const hipAngle = (P: Pose) => angleAt(P.neck, P.hip, P.legs.R.knee);

export const barbellHipThrust: Demo = {
  id: 'barbell-hip-thrust',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: HT_TEMPO,
  words: { ecc: 'Lower', conc: 'Thrust', top: 'Squeeze' },
  muscles: [
    { m: 'glutes', act: 0.95 },
    { m: 'hamstrings', act: 0.45 },
    { m: 'quads', act: 0.4 },
  ],
  pose: (p, mode) => hipThrustPose(p, mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 90));
    cv.push(-40, path('fd-pad', wbox(cv, [EDGE[0] - 22, EDGE[1] - 3.5, 0], 44, 7, 34)));
    post(cv, [EDGE[0] - 30, 0, 0], [EDGE[0] - 30, EDGE[1] - 7, 0], 7, 'fd-eq2', -60);
    const bar = mix3(P.arms.R.h, P.arms.L.h, 0.5);
    barbell(cv, bar, Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) pts.push(madd(hipThrustTrunk(i / 12, mode).hip, [0, 0, 1], 0));
    cv.over.push(track(cv, pts));
    cv.over.push(angleArc(cv, P.neck, P.hip, P.legs.R.knee, hipAngle(P), (mode === 'arch' || mode === 'half') && p > 0.85, 10));
    if (mode === 'arch' && p > 0.6) cv.over.push(warn(cv, P.waist, 8));
    if (mode === 'right' && p > 0.9) cv.over.push(label(cv, P.legs.R.knee, 'shins vertical', { dx: 8, dy: -8 }));
  },
  readouts: [{ label: 'Hip angle', value: hipAngle, hint: (v, mode) => (v > 172 && mode === 'arch' ? { text: 'arching, not hips', bad: true } : v > 168 ? 'hips locked out' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Sit with your upper back against a bench, the padded bar over your hip crease, feet flat about shoulder width.',
      at: startOf(HT_TEMPO, 'pause') + 0.2,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 6, q[1] - 14];
      },
    },
    {
      title: 'Thrust',
      text: 'Tuck your chin, drive through your heels and push your hips up until your body is flat from shoulders to knees, shins vertical. Squeeze your glutes for a second.',
      at: startOf(HT_TEMPO, 'top') + 0.4,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0], q[1] - 18];
      },
    },
    {
      title: 'Lower',
      text: 'Lower your hips under control until they’re just above the floor, keeping your ribs down.',
      at: 1,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 6, q[1] + 14];
      },
    },
  ],
  mistakes: [
    {
      id: 'arch',
      label: 'Arching the back',
      looks: 'At the top your ribs flare and your lower back bends backward while your hips stay low.',
      why: 'The lower back finishes the lift instead of the glutes, and it gets squeezed under the bar.',
      fix: 'Keep your chin tucked and ribs down, and finish by squeezing your glutes, not by arching.',
    },
    {
      id: 'half',
      label: 'Not locking out',
      looks: 'Your hips stop below the line of your shoulders and knees.',
      why: 'The glutes work hardest at the top, where the hips are fully straight.',
      fix: 'Drive your hips all the way up until your body is flat, then hold for a second.',
    },
  ],
};
