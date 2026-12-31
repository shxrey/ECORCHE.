import { arms, leg, pose, sign, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, capsule, floor, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { post } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * Leaned-Back Leg Extensions (legs-a5, legs-b5): the back pad reclined, so
 * the hips open up and the rectus femoris (the quad head that crosses the
 * hip) is stretched at the bottom of every rep.
 */

const SEAT = 50;
const HIP: V3 = [0, SEAT + 7, 0];
const LEAN = -32;
const Z: V3 = [0, 0, 1];
const KNEE_X = 43;

/** The shin's direction for a knee bend (interior angle k): straight down at 90°, straight ahead at 180°. */
const shinDir = (k: number): V3 => {
  const a = (180 - k) * DEG;
  return [Math.cos(a), -Math.sin(a), 0];
};

function at(p: number, mode: string, phase: PhaseKind, settles = false): Pose {
  let k = mix(76, 172, p);
  let lean = LEAN;
  let lift = 0;
  if (mode === 'upright') lean = -4;
  if (mode === 'short') k = mix(112, 172, p);
  if (mode === 'swing' && phase !== 'ecc') lift = 7 * sstep(0.55, 1, p);
  // as drawn, the hips settle back early on the way down instead of dropping in one frame
  if (mode === 'swing' && phase === 'ecc' && settles) lift = 7 * sstep(0.7, 1, p);
  const hip: V3 = [HIP[0], HIP[1] + lift, HIP[2]];
  const t = trunk({ hip, lean, nod: -lean * 0.45 });
  const foot = (s: Side) => {
    const knee: V3 = [KNEE_X, SEAT + 7, sign(s) * 10];
    const sd = shinDir(k);
    const ankle = madd(knee, sd, 43);
    const a = (180 - k) * DEG;
    return leg(t, s, { ankle, dir: [Math.sin(a), Math.cos(a), 0], up: [-sd[0], -sd[1], 0], knee: [0.2, 1, 0] });
  };
  const hand = (s: Side): V3 => [6, SEAT + 1 + lift * 0.9, sign(s) * 27];
  const spec = (s: Side) => ({ hand: hand(s), elbow: [-0.7, -0.4, sign(s) * 0.5] as V3, palm: [0, 0, -sign(s)] as V3 });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const hipAngle = (P: Pose) => angleAt(P.neck, P.hip, P.legs.R.knee);
const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];

export const legExtension: Demo = {
  id: 'leg-extension',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: TEMPO,
  words: { ecc: 'Lower', conc: 'Extend' },
  muscles: [
    { m: 'quads', act: 0.88 },
    { m: 'rectusFemoris', act: 0.8 },
  ],
  pose: at,
  drawn: (p, mode, phase) => at(p, mode, phase, true),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [20, 0, 0], 70));
    // the seat, the reclined back pad and the frame
    cv.push(-11, path('fd-pad', wbox(cv, [16, SEAT - 3, 0], 50, 6.5, 40)));
    const pel = trunk({ hip: HIP, lean: mode === 'upright' ? -4 : LEAN }).pelvis;
    cv.push(-12, path('fd-pad', box(cv, madd(madd(HIP, pel.u, 30), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 62, 34)));
    post(cv, [14, 2, 0], [14, SEAT - 6, 0], 7, 'fd-eq2', -60);
    post(cv, [-30, 3, 0], [55, 3, 0], 6, 'fd-eq2', -60);
    // the lever: from the pivot at the knee to the pad on the lower shins
    const L = P.legs.R;
    const sd = shinDir(kneeAngle(P));
    const front: V3 = [-sd[1], sd[0], 0];
    const pad = madd(madd(madd(L.knee, sd, 35), front, 5.5), Z, -L.knee[2]);
    cv.push(cv.depth(pad) + 0.5, path('fd-pad', capsule(cv, madd(pad, Z, -17), 4.6, madd(pad, Z, 17), 4.6)));
    const pivot: V3 = [KNEE_X, SEAT + 7, 24];
    cv.push(cv.depth(pivot), path('fd-eq', capsule(cv, pivot, 2.6, madd(pad, Z, 24), 2.2)));
    cv.push(cv.depth(pivot) + 0.1, path('fd-eq2', capsule(cv, pivot, 4, pivot, 4)));
    cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), false, 8));
    if (mode === 'upright') cv.over.push(warn(cv, P.hip, 8));
    if (mode === 'swing' && p > 0.6) cv.over.push(warn(cv, madd(P.hip, P.pelvis.u, -9), 7));
  },
  readouts: [
    { label: 'Knee angle', value: kneeAngle, hint: (v) => (v < 95 ? 'deep stretch' : v > 165 ? 'legs straight' : '') },
    {
      label: 'Hip angle',
      value: hipAngle,
      hint: (v) => (v < 112 ? { text: 'hips closed: less stretch', bad: true } : 'hips open: more stretch'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Recline the back pad and lean back against it. Line your knees up with the machine’s pivot and put the pad on your lower shins.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 14, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower the pad for 3 seconds, as far back as your knees bend.',
      at: startOf(TEMPO, 'ecc') + 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] + 14, q[1]];
      },
    },
    {
      title: 'Stretch',
      text: 'Hold the bottom for 1 second. With your hips open, this is where the front of your thigh stretches most.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] - 10, q[1] - 13];
      },
    },
    {
      title: 'Extend',
      text: 'Straighten your legs fully and squeeze your quads at the top, hips down on the seat.',
      at: startOf(TEMPO, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.toe);
        return [q[0] + 10, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'upright',
      label: 'Sitting upright',
      looks: 'Sitting bolt upright against an upright back pad.',
      why: 'With your hips bent, the rectus femoris (the quad muscle that crosses the hip) stays slack, so it misses the stretch this setup is built for.',
      fix: 'Recline the pad, or lean back against it, so your hips open up.',
    },
    {
      id: 'short',
      label: 'Short reps',
      looks: 'Letting the pad back only partway, knees never bending much past 90°.',
      why: 'You skip the bottom: the stretched position this leaned-back setup is for.',
      fix: 'Lower until your knees are fully bent, then hold for a second.',
    },
    {
      id: 'swing',
      label: 'Kicking it up',
      looks: 'Kicking the weight up fast, your hips lifting off the seat at the top.',
      why: 'Momentum lifts the weight instead of your quads, and you skip the slow lowering this program asks for.',
      fix: 'Hold the handles, keep your hips down, lift under control and take 3 seconds to lower.',
      tempo: [
        ['ecc', 1],
        ['pause', 0],
        ['conc', 0.6],
        ['top', 0.2],
      ],
    },
  ],
};
