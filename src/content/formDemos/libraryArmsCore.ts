import { arms, BODY, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell, post, rod } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, mix3, norm, rot, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, legDirs, toward } from './limbs';
import { apart } from './redraw';

/**
 * Library demos (Phase 2, batch 2): the EZ-Bar Curl,
 * Reverse-Grip EZ-Bar Curl, Seated Dumbbell Overhead Extension and the
 * Hanging Knee Raise.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const CURL_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];
/** Forearm from the upper arm, the elbow bent to `bend`°: about +z, so down turns forward and up turns back. */
const forearm = (ua: V3, bend: number): V3 => rot(norm(ua), Z, 180 - bend);
const standFeet = (t: Trunk) => ({
  R: leg(t, 'R', { foot: [10, 0, 14], ...footAngles('R', 0, 8), knee: [1, 0, 0] }),
  L: leg(t, 'L', { foot: [10, 0, -14], ...footAngles('L', 0, 8), knee: [1, 0, 0] }),
});
const between = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
const EZ = { half: 62, sleeve: 44, plates: [[50, 16, 3.5]] as [number, number, number][] };

/* ---------- EZ-Bar Curl and Reverse-Grip EZ-Bar Curl ---------- */

type Grip = 'under' | 'over';

function ezCurlPose(grip: Grip, p: number, mode: string): Pose {
  const q = smooth(p);
  const sway = mode === 'swing' ? 12 * Math.sin(Math.PI * q) : 0;
  const t = trunk({ hip: [-2, STAND_HIP - 0.3, 0], lean: 2 - sway, nod: -2 });
  const bend = mix(172, grip === 'over' ? 50 : 42, q);
  const spec = (s: Side) => {
    const k = sign(s);
    const forward = mode === 'elbow' ? 38 * q : 0;
    const ua = rot(norm([0.06, -1, grip === 'over' ? 0.06 * k : 0.03 * k]), Z, forward);
    const fa = forearm(ua, bend);
    // an underhand grip's palm faces the way the forearm turns (forward and up); an overhand one, the other way
    const palm = rot(fa, Z, grip === 'under' ? 90 : -90);
    if (mode === 'wrist') {
      // the knuckles tip back toward the back of the hand; the fist sits off the wrist, not on the forearm's line
      const handDir = rot(fa, Z, 35 * q);
      const wrist = madd(madd(t.shoulder[s], ua, BODY.upperArm), fa, BODY.forearm);
      return { ...armDirs(t, s, ua, fa, { palm, handDir }), hand: madd(wrist, handDir, BODY.forearmGrip - BODY.forearm) };
    }
    return armDirs(t, s, ua, fa, { palm });
  };
  return pose(t, arms(t, spec('R'), spec('L')), standFeet(t));
}

function makeEzCurl(grip: Grip): Demo {
  const over = grip === 'over';
  const at = (p: number, mode: string) => ezCurlPose(grip, p, mode);
  return {
    id: over ? 'reverse-ez-bar-curl' : 'ez-bar-curl',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'front', label: 'Front', cam: CAMS.front },
    ],
    tempo: CURL_TEMPO,
    words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
    muscles: over
      ? [
          { m: 'brachioradialis', act: 0.85 },
          { m: 'brachialis', act: 0.78 },
          { m: 'forearmExtensors', act: 0.55 },
          { m: 'biceps', act: 0.45 },
        ]
      : [
          { m: 'biceps', act: 0.9 },
          { m: 'brachialis', act: 0.65 },
          { m: 'brachioradialis', act: 0.45 },
        ],
    pose: at,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [5, 0, 0], 70));
      barbell(cv, between(P), Z, EZ);
      if (view === 'side') {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
        if (mode === 'elbow' && p > 0.4) cv.over.push(warn(cv, A.e, 6));
        if (mode === 'swing' && p > 0.2 && p < 0.85) cv.over.push(warn(cv, P.waist, 8));
        if (mode === 'wrist' && p > 0.5) cv.over.push(warn(cv, A.w, 5.5));
      } else if (p > 0.85 && mode === 'right') cv.over.push(label(cv, between(P), over ? 'overhand, outer bends' : 'underhand, on the bends', { dy: -14, anchor: 'middle' }));
    },
    readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arms straight' : v < 60 ? 'top' : '') }],
    steps: [
      {
        title: 'Grip',
        text: over
          ? 'Hold the EZ bar overhand on its outer bends, arms straight, elbows at your sides.'
          : 'Hold the EZ bar underhand on its inner or outer bends, arms straight, elbows at your sides.',
        at: startOf(CURL_TEMPO, 'pause') + 0.5,
        during: ['pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(between(P));
          return [q[0] + 12, q[1] + 4];
        },
      },
      {
        title: 'Curl',
        text: over
          ? 'Curl the bar up with your wrists straight, knuckles leading, elbows still at your sides.'
          : 'Curl the bar up with your elbows pinned to your sides and squeeze at the top.',
        at: startOf(CURL_TEMPO, 'top') + 0.2,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(between(P));
          return [q[0] + 10, q[1] - 8];
        },
      },
      {
        title: 'Lower',
        text: over ? 'Lower slowly, for 3 seconds, to straight arms.' : 'Lower for 3 seconds to straight arms under control.',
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
        looks: 'Leaning back and rocking your hips to get the bar up.',
        why: 'Your back and hips lift the weight instead of your arms.',
        fix: 'Stand still with your elbows at your sides, and go lighter if you need to swing.',
      },
      over
        ? {
            id: 'wrist',
            label: 'Wrists bending back',
            looks: 'Your knuckles drop back toward you as the bar comes up.',
            why: 'It strains the wrists and lets the forearms off the work they’re there to do.',
            fix: 'Keep your wrists straight, knuckles in line with your forearms, and go lighter.',
          }
        : {
            id: 'elbow',
            label: 'Elbows drifting forward',
            looks: 'Your elbows travel forward as the bar comes up.',
            why: 'The front delts join in and the curl gets easier at the top, where it should be hardest.',
            fix: 'Pin your elbows to your sides; only your forearms move.',
          },
    ],
  };
}

export const ezBarCurl = makeEzCurl('under');
export const reverseEzBarCurl = makeEzCurl('over');

/* ---------- Seated Dumbbell Overhead Extension ---------- */

const OE_HIP: V3 = [0, 55, 0];

function overheadExtPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const t = trunk({ hip: OE_HIP, lean: -4, nod: 4 });
  const bend = mix(mode === 'half' ? 105 : 48, 174, q);
  const spec = (s: Side) => {
    const k = sign(s);
    // upper arms up beside the head, elbows pointing up (or out, for the mistake)
    const ua = norm([0.12, 1, mode === 'flare' ? 0.75 * k : 0.06 * k]);
    const fa = forearm(ua, bend);
    // both hands under the dumbbell's top plate, side by side
    const inward = mode === 'flare' ? 0 : -0.16 * k;
    return armDirs(t, s, ua, norm([fa[0], fa[1], fa[2] + inward]), { palm: rot(fa, Z, 90) });
  };
  const legOf = (s: Side) => leg(t, s, { foot: [44, 0, sign(s) * 18], knee: [1, 0.2, 0.12 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const dumbbellOverheadExtension: Demo = {
  id: 'dumbbell-overhead-extension',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: CURL_TEMPO,
  words: { ecc: 'Lower', conc: 'Extend', pause: 'Stretch' },
  muscles: [
    { m: 'tricepsLong', act: 0.9 },
    { m: 'tricepsLateral', act: 0.65 },
  ],
  pose: (p, mode) => overheadExtPose(p, mode),
  // both hands under the one dumbbell, wherever the elbows go
  drawn: (p, mode) => apart(overheadExtPose(p, mode), 5, { flare: mode === 'flare' ? 1.6 : 0 }),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 75));
    cv.push(-40, path('fd-pad', box(cv, [4, OE_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 30)));
    cv.push(-41, path('fd-pad', box(cv, [-14, OE_HIP[1] + 24, 0], [0, 1, 0], [-1, 0, 0], Z, 46, 6.5, 28)));
    post(cv, [-4, 0, 0], [-4, OE_HIP[1] - 12, 0], 6);
    // the dumbbell hangs on its end from the hands, its top plate resting on the palms
    dumbbell(cv, madd(between(P), [0, 1, 0], -9), [0, 1, 0], { half: 15, r: 8.5 });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
      if (p < 0.1) cv.over.push(label(cv, A.e, mode === 'half' ? 'barely bent' : 'triceps stretched', { dx: 10, dy: -6, bad: mode === 'half' }));
    } else if (mode === 'flare') for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v < 70 ? 'deep stretch' : v > 165 ? 'locked out' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Sit tall holding one dumbbell overhead with both hands under the top plate, arms straight.',
      at: startOf(CURL_TEMPO, 'top') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(between(P));
        return [q[0] + 12, q[1] - 4];
      },
    },
    {
      title: 'Lower',
      text: 'Lower it behind your head for 3 seconds, elbows pointing up, until they’re fully bent and the triceps stretch.',
      at: startOf(CURL_TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Extend',
      text: 'Straighten your arms to press it back overhead; only your forearms move.',
      at: startOf(CURL_TEMPO, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(between(P));
        return [q[0] + 12, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The dumbbell only drops to the top of your head.',
      why: 'Overhead, the long head of the triceps is stretched; the deep half is what this lift is for.',
      fix: 'Lower until your elbows are fully bent, using less weight if you need to.',
    },
    {
      id: 'flare',
      label: 'Elbows flaring',
      looks: 'Your elbows splay out wide as the dumbbell comes down.',
      why: 'It takes the stretch off the triceps and twists the shoulders.',
      fix: 'Keep your elbows pointing up, close beside your head.',
    },
  ],
};

/* ---------- Hanging Knee Raise ---------- */

const KR_BAR_Y = 226;
const KR_GRIP = 24;

function kneeRaisePose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.55 * p : p);
  const swing = mode === 'swing' ? 14 * Math.sin(Math.PI * 2 * p) : 0;
  // at the top the pelvis rolls up (a posterior tilt) and the lower back rounds
  const roll = sstep(0.6, 1, q);
  const make = (hip: V3) => trunk({ hip, lean: -4 * roll + swing * 0.6, lumbar: 18 * roll, nod: -4, elev: -1.5 });
  const probe = make([0, 0, 0]);
  const shoulder = probe.shoulder.R;
  const t = make([-shoulder[0] + swing * 0.8, KR_BAR_Y - 61 - shoulder[1], 0]);
  const spec = (s: Side) => ({ hand: [0, KR_BAR_Y, sign(s) * KR_GRIP] as V3, elbow: [0.2, -0.4, sign(s)] as V3, palm: [1, 0, 0] as V3 });
  const thigh = (s: Side) => toward([0.08, -1, 0.03 * sign(s)], [1, 0.55, 0.06 * sign(s)], q);
  const shin = toward([-0.05, -1, 0], [0.25, -1, 0], q);
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, thigh(s), shin));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

const hipFlexion = (P: Pose) => {
  const th = norm(sub(P.legs.R.knee, P.legs.R.hip));
  return Math.acos(Math.max(-1, Math.min(1, -th[1]))) / DEG;
};

export const hangingKneeRaise: Demo = {
  id: 'hanging-knee-raise',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Raise', top: 'Curl up' },
  muscles: [
    { m: 'lowerAbs', act: 0.85 },
    { m: 'abs', act: 0.72 },
    { m: 'hipFlexors', act: 0.75 },
    { m: 'obliques', act: 0.45 },
  ],
  pose: (p, mode) => kneeRaisePose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    rod(cv, [0, KR_BAR_Y, -62], [0, KR_BAR_Y, 62], 1.8, cv.depth([0, KR_BAR_Y, 0]) + (view === 'side' ? -1 : 1));
    for (const k of [-1, 1]) post(cv, [0, 0, k * 64], [0, KR_BAR_Y + 4, k * 64], 6, 'fd-eq2', -80);
    if (view === 'side') {
      if (p > 0.9) cv.over.push(label(cv, P.legs.R.knee, mode === 'short' ? 'hip height only' : 'knees to the chest', { dx: 10, dy: -4, bad: mode === 'short' }));
      if (mode === 'swing' && Math.abs(Math.sin(Math.PI * 2 * p)) > 0.6) cv.over.push(warn(cv, P.hip, 8));
    }
  },
  readouts: [{ label: 'Hip bend', value: hipFlexion, hint: (v) => (v > 110 ? 'knees to the chest' : v < 15 ? 'hanging' : '') }],
  steps: [
    {
      title: 'Hang',
      text: 'Hang from the bar (or in ab straps, or braced on a captain’s chair), legs straight down and still.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 14, q[1]];
      },
    },
    {
      title: 'Raise',
      text: 'Curl your knees up toward your chest, rolling your pelvis up at the top.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower slowly, for 3 seconds, without letting your legs swing.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'short',
      label: 'Stopping at the hips',
      looks: 'Your knees come up to hip height and no higher, back flat.',
      why: 'That much is mostly your hip flexors; the abs work when the pelvis rolls up at the top.',
      fix: 'Keep going past hip height until your pelvis curls up toward your ribs.',
    },
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'Your whole body rocks back and forth to throw the knees up.',
      why: 'Momentum does the lifting and the abs barely work.',
      fix: 'Pause at the bottom until you’re still, and lower slowly every rep.',
    },
  ],
};
