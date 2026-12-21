import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, cableLine, column, dumbbell, post, rope } from '@/lib/formDemo/kit';
import { add, angleAt, madd, mix, mix3, mul, norm, rot, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, legDirs, toward } from './limbs';

/**
 * Library demos (Phase 2, drafts until checked): Hammer Curls, Incline
 * Dumbbell Curls, Skull Crushers, Dumbbell Lateral Raises and the Standing
 * Cable Crunch.
 */

const Z: V3 = [0, 0, 1];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const CURL_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];
/** Forearm from the upper arm, the elbow bent to `bend`°, turning forward and up (about +z). */
const forearm = (ua: V3, bend: number): V3 => rot(norm(ua), Z, 180 - bend);
const standFeet = (t: ReturnType<typeof trunk>) => ({
  R: leg(t, 'R', { foot: [10, 0, 14], ...footAngles('R', 0, 8), knee: [1, 0, 0] }),
  L: leg(t, 'L', { foot: [10, 0, -14], ...footAngles('L', 0, 8), knee: [1, 0, 0] }),
});

/* ---------- Hammer Curls ---------- */

function hammerPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const sway = mode === 'swing' ? 12 * Math.sin(Math.PI * q) : 0;
  const t = trunk({ hip: [-2, STAND_HIP - 0.3, 0], lean: 2 - sway, nod: -2 });
  const bend = mix(172, 42, q);
  const spec = (s: Side) => {
    const k = sign(s);
    const forward = mode === 'elbow' ? 38 * q : 0;
    const ua = rot(norm([0.06, -1, 0.07 * k]), Z, forward);
    return armDirs(t, s, ua, forearm(ua, bend), { palm: [0, 0, -k] });
  };
  return pose(t, arms(t, spec('R'), spec('L')), standFeet(t));
}

export const hammerCurl: Demo = {
  id: 'hammer-curl',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'brachialis', act: 0.85 },
    { m: 'brachioradialis', act: 0.8 },
    { m: 'biceps', act: 0.62 },
  ],
  pose: (p, mode) => hammerPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [5, 0, 0], 70));
    // a hammer grip: the handle runs front to back with the arm down, upright with the forearm level
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, rot(norm(sub(P.arms[s].h, P.arms[s].e)), Z, 90), { half: 14, r: 7.5 });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
      if (mode === 'elbow' && p > 0.4) cv.over.push(warn(cv, A.e, 6));
      if (mode === 'swing' && p > 0.2 && p < 0.85) cv.over.push(warn(cv, P.waist, 8));
    } else if (p > 0.8 && mode === 'right') cv.over.push(label(cv, P.arms.R.h, 'palms facing in', { dx: 10, dy: -4 }));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arms straight' : v < 60 ? 'top' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Stand tall with a dumbbell in each hand at your sides, palms facing each other.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 8];
      },
    },
    {
      title: 'Curl',
      text: 'Curl the dumbbells up with your elbows pinned to your sides and your palms still facing in, until your forearms are vertical.',
      at: startOf(CURL_TEMPO, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to straight arms.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'Leaning back and rocking your body to get the dumbbells up.',
      why: 'Your back and hips lift the weight instead of your arms.',
      fix: 'Stand still with your elbows at your sides, and go lighter if you need to swing.',
    },
    {
      id: 'elbow',
      label: 'Elbows drifting forward',
      looks: 'Your elbows travel forward as the dumbbells come up.',
      why: 'The front delts join in and the curl gets easier at the top, where it should be hardest.',
      fix: 'Pin your elbows to your sides; only your forearms move.',
    },
  ],
};

/* ---------- Incline Dumbbell Curls ---------- */

const INC_HIP: V3 = [0, 58, 0];

function inclineCurlPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const t = trunk({ hip: INC_HIP, lean: -45, nod: 20 });
  const bend = mix(mode === 'short' ? 122 : 174, 48, q);
  const spec = (s: Side) => {
    const k = sign(s);
    const ua = rot(norm([0, -1, 0.06 * k]), Z, mode === 'forward' ? 45 * q : 0);
    return armDirs(t, s, ua, forearm(ua, bend));
  };
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, [1, -0.2, 0.12 * sign(s)], [0.25, -1, 0]));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const inclineDumbbellCurl: Demo = {
  id: 'incline-dumbbell-curl',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'biceps', act: 0.88 },
    { m: 'brachialis', act: 0.5 },
  ],
  pose: (p, mode) => inclineCurlPose(p, mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    const pel = trunk({ hip: INC_HIP, lean: -45 }).pelvis;
    cv.push(-35, path('fd-pad', box(cv, madd(madd(INC_HIP, pel.u, 32), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 74, 28)));
    cv.push(-34, path('fd-pad', wbox(cv, [6, INC_HIP[1] - 10, 0], 34, 6.5, 30)));
    post(cv, [4, 0, 0], [4, INC_HIP[1] - 13, 0], 6);
    post(cv, [-36, 0, 0], madd(madd(INC_HIP, pel.u, 30), pel.f, -16), 5);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 14, r: 7.5 });
    const A = P.arms.R;
    cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
    if (p < 0.2 && mode === 'right') cv.over.push(label(cv, A.e, 'arms behind the body', { dx: 8, dy: 10 }));
    if (mode === 'forward' && p > 0.5) cv.over.push(warn(cv, A.e, 6));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 165 ? 'full stretch' : v < 60 ? 'top' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie back on a 45–60° bench and let your arms hang straight down behind your torso, palms forward.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 4, q[1] - 14];
      },
    },
    {
      title: 'Curl',
      text: 'Curl up without letting your elbows come forward, and squeeze at the top.',
      at: startOf(CURL_TEMPO, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds all the way to straight arms and feel the stretch in your biceps.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 8, q[1] + 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'forward',
      label: 'Elbows coming forward',
      looks: 'Your upper arms swing forward as you curl.',
      why: 'The arms-behind position is what stretches the long head of the biceps; swinging forward gives it up.',
      fix: 'Keep your upper arms hanging straight down and move only your forearms.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your arms never straighten at the bottom.',
      why: 'The stretch is the reason to do this curl.',
      fix: 'Go lighter and lower until your arms are straight, then hold for a moment.',
    },
  ],
};

/* ---------- Skull Crushers ---------- */

const SK_HIP: V3 = [0, 53, 0];

function skullPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const t = trunk({ hip: SK_HIP, lean: -90, thoracic: -4, protract: -2, nod: 4 });
  const bend = mix(68, 168, q);
  const spec = (s: Side) => {
    const k = sign(s);
    let ua = norm([-0.24, 1, (mode === 'flare' ? 0.55 : 0.08) * k]);
    if (mode === 'drift') ua = rot(ua, Z, -mix(0, 34, q));
    return armDirs(t, s, ua, forearm(ua, bend), { palm: [0, 1, 0] });
  };
  const legOf = (s: Side) => leg(t, s, { foot: [SK_HIP[0] + 46, 0, sign(s) * 30], knee: [0.4, 1, 0.3 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const skullCrusher: Demo = {
  id: 'skull-crusher',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  words: { ecc: 'Lower', conc: 'Extend' },
  muscles: [
    { m: 'tricepsLong', act: 0.85 },
    { m: 'triceps', act: 0.8 },
  ],
  pose: (p, mode) => skullPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 95));
    cv.push(-35, path('fd-pad', box(cv, [-22, 41, 0], [1, 0, 0], [0, 1, 0], Z, 118, 8, 28)));
    post(cv, [-70, 0, 0], [-70, 37, 0], 6);
    post(cv, [25, 0, 0], [25, 37, 0], 6);
    barbell(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), Z, { half: 64, sleeve: 44, plates: [[50, 15, 3.6]] });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
      if (p < 0.2) cv.over.push(label(cv, A.h, 'behind the head', { dx: 0, dy: 16, anchor: 'middle' }));
      if (mode === 'drift' && p > 0.5) cv.over.push(warn(cv, A.e, 6));
    } else if (mode === 'flare') for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v < 80 ? 'triceps stretched' : v > 160 ? 'arms straight' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie on a flat bench holding an EZ bar over your forehead, arms angled slightly back toward your head.',
      at: 5.35 - 0.1,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 6, q[1] - 14];
      },
    },
    {
      title: 'Lower',
      text: 'Bend only at the elbows and lower the bar for 3 seconds to just behind the top of your head. Hold for a second.',
      at: 3.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] - 10];
      },
    },
    {
      title: 'Extend',
      text: 'Straighten your arms back to the start, upper arms still.',
      at: 4.6,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbows flaring',
      looks: 'Your elbows point out to the sides instead of up.',
      why: 'It takes tension off the triceps and twists the elbow joint.',
      fix: 'Keep your elbows pointing up, about shoulder width apart.',
    },
    {
      id: 'drift',
      label: 'Turning it into a press',
      looks: 'Your upper arms swing toward your feet as the bar comes up.',
      why: 'The chest and shoulders help, and the triceps lose the stretch the angled-back arms gave them.',
      fix: 'Keep your upper arms angled slightly back the whole set.',
    },
  ],
};

/* ---------- Dumbbell Lateral Raises ---------- */

function lateralPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const sway = mode === 'swing' ? 14 * Math.sin(Math.PI * q) : 0;
  const t = trunk({ hip: [-2, STAND_HIP - 0.3, 0], lean: 8 - sway, nod: -6, elev: mode === 'shrug' ? 5 * q : 0 });
  const F = t.thorax;
  const a = (mix(10, mode === 'shrug' ? 108 : 86, q) * Math.PI) / 180;
  const spec = (s: Side) => {
    const k = sign(s);
    const ua = add(add(mul(F.u, -Math.cos(a)), mul(F.r, k * Math.sin(a))), mul(F.f, 0.22));
    const fa = add(ua, mul(F.f, 0.22));
    return armDirs(t, s, ua, fa, { palm: toward(mul(F.r, -k), mul(F.u, -1), q) });
  };
  return pose(t, arms(t, spec('R'), spec('L')), standFeet(t));
}

export const dumbbellLateralRaise: Demo = {
  id: 'dumbbell-lateral-raise',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: [
    ['ecc', 3],
    ['pause', 0.3],
    ['conc', 1],
    ['top', 0.4],
  ],
  words: { ecc: 'Lower', conc: 'Raise' },
  muscles: [
    { m: 'sideDelt', act: 0.9 },
    { m: 'upperTraps', act: 0.4 },
    { m: 'frontDelt', act: 0.3 },
  ],
  pose: (p, mode) => lateralPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [5, 0, 0], 70));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, P.thorax.f, { half: 13, r: 6.5 });
    if (view === 'front') {
      if (mode === 'shrug' && p > 0.6) cv.over.push(warn(cv, P.neck, 8));
      if (mode === 'right' && p > 0.9) cv.over.push(label(cv, P.arms.R.e, 'shoulder height', { dx: 6, dy: -10 }));
    } else if (mode === 'swing' && p > 0.2 && p < 0.85) cv.over.push(warn(cv, P.waist, 8));
  },
  steps: [
    {
      title: 'Set up',
      text: 'Stand with the dumbbells at your sides, leaning slightly forward, elbows soft.',
      at: 3.1,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 14, q[1] - 6];
      },
    },
    {
      title: 'Raise',
      text: 'Raise the dumbbells out to your sides to about shoulder height, leading with your elbows, pinkies level with your thumbs.',
      at: 4.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 4, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds without letting the dumbbells rest against your legs.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'shrug',
      label: 'Shrugging',
      looks: 'Your shoulders hike up toward your ears and the dumbbells go above shoulder height.',
      why: 'The upper traps take over from the side delts.',
      fix: 'Keep your shoulders down and stop at shoulder height.',
    },
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'Your body rocks back to throw the dumbbells up.',
      why: 'Momentum lifts the weight, so the side delts barely work.',
      fix: 'Go lighter and keep your torso still.',
    },
  ],
};

/* ---------- Standing Cable Crunch ---------- */

const SC_PULLEY: V3 = [-48, 205, 0];

function standingCrunchPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'half' ? 0.5 * p : p);
  const hips = mode === 'hips';
  const t = trunk({
    hip: [0, STAND_HIP - 1.5, 0],
    lean: hips ? mix(0, 48, q) : mix(-3, 8, q),
    lumbar: hips ? 0 : mix(-6, 28, q),
    thoracic: hips ? 0 : mix(0, 26, q),
    nod: mix(-4, 18, q),
  });
  const H = t.headF;
  const spec = (s: Side) => {
    const k = sign(s);
    const hand = madd(madd(madd(t.head, H.r, k * 10), H.f, -1), H.u, -3);
    return { hand, elbow: add(mul(t.thorax.f, 0.8), mul(t.thorax.u, -1)), palm: mul(H.r, -k) };
  };
  return pose(t, arms(t, spec('R'), spec('L')), standFeet(t));
}

export const standingCableCrunch: Demo = {
  id: 'standing-cable-crunch',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  words: { ecc: 'Return', conc: 'Crunch' },
  muscles: [
    { m: 'abs', act: 0.88 },
    { m: 'obliques', act: 0.5 },
  ],
  pose: (p, mode) => standingCrunchPose(p, mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 80));
    const pl = column(cv, SC_PULLEY[0] - 4, 0, SC_PULLEY[1], [4, 0, 0]);
    const clip = madd(P.head, norm([pl[0] - P.head[0], pl[1] - P.head[1], 0]), 14);
    cableLine(cv, pl, clip);
    rope(cv, clip, [P.arms.R.h, P.arms.L.h]);
    if (mode === 'hips' && p > 0.4) cv.over.push(warn(cv, P.hip, 8));
    if (mode === 'right' && p > 0.85) cv.over.push(label(cv, P.waist, 'spine rounded, hips still', { dx: 12, dy: 6 }));
  },
  steps: [
    {
      title: 'Set up',
      text: 'Face away from a high pulley and hold a rope beside your head. Stand tall with your knees soft.',
      at: 0.05,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 14, q[1] - 6];
      },
    },
    {
      title: 'Crunch',
      text: 'Curl your ribs down toward your hips, rounding your spine. Your hips and arms stay still.',
      at: 4.6,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] + 14, q[1]];
      },
    },
    {
      title: 'Return',
      text: 'Uncurl for 3 seconds until you stand tall and feel your abs stretch.',
      at: 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 12, q[1] - 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'hips',
      label: 'Bending at the hips',
      looks: 'Your back stays straight and you bow forward from the hips.',
      why: 'The abs work by rounding the spine; hinging at the hips hands the work to the hip flexors.',
      fix: 'Keep your hips still and think of curling your ribs toward your belly button.',
    },
    {
      id: 'half',
      label: 'Tiny range',
      looks: 'You only nod your head and shoulders forward a little.',
      why: 'The abs barely shorten, so they barely work.',
      fix: 'Round all the way down until your ribs are close to your hips.',
    },
  ],
};
