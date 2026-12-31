import { ankleOver, arms, footAngles, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, warn, type Canvas } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, dumbbell, handle, post } from '@/lib/formDemo/kit';
import { add, angleAt, dist, madd, mix, mix3, mul, norm, smooth, solve, sstep, type V3 } from '@/lib/formDemo/math';
import { dirAt, toward } from './limbs';
import { handsBy, onLever, rearm, toesFlat } from './redraw';

/**
 * Library demos (Phase 2, batch 3): the Low-to-High
 * Cable Fly, Incline Machine Press, Push-Ups, Diamond Push-Ups and the Flat
 * Dumbbell Fly.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const bendRead = { label: 'Elbow bend', value: elbowBend };
const SQUEEZE: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.6],
];

/* ---------- Low-to-High Cable Fly ---------- */

const LH_HIP: V3 = [-2, 89, 0];
const LH_PULLEY = (s: Side): V3 => [-52, 12, sign(s) * 62];

function lowHighPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.35 + 0.65 * p : p);
  const t = trunk({ hip: LH_HIP, lean: 6, nod: -4, protract: mix(-2, 1, q) });
  const spec = (s: Side) => {
    const k = sign(s);
    // the hands sweep on an arc from behind the hips, out to the sides, up and in to chin height
    const d = toward([-0.3, -1, 0.42 * k], [1, 0.2, -0.13 * k], q);
    const reach = mode === 'bent' ? mix(57, 40, q) : 57;
    return { hand: madd(t.shoulder[s], d, reach), elbow: [0, -1, k * 0.7] as V3, palm: toward([1, 0.2, 0], [0, 1, 0], q) };
  };
  const legs = {
    R: leg(t, 'R', { foot: [26, 0, 12], ...footAngles('R', 0, 6), knee: [1, 0, 0.05] }),
    L: leg(t, 'L', { foot: [-22, 0, -12], ...footAngles('L', 24, 6), knee: [1, 0, -0.05] }),
  };
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

/** Behind the hips the elbows point back, not down and out: the arms bend the way arms do. */
function lowHighDrawn(p: number, mode: string): Pose {
  let P = toesFlat(lowHighPose(p, mode));
  for (const s of SIDES) {
    const A = P.arms[s];
    const k = sign(s);
    P = rearm(P, s, { hand: A.h, elbow: mix3([-1, 0, 0.35 * k], [0, -1, 0.7 * k], sstep(-14, 34, A.h[0])), palm: A.palm });
  }
  return P;
}

export const lowToHighCableFly: Demo = {
  id: 'low-to-high-cable-fly',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Lower', conc: 'Sweep up', top: 'Squeeze', pause: 'Stretch' },
  muscles: [
    { m: 'upperChest', act: 0.86 },
    { m: 'frontDelt', act: 0.62 },
    { m: 'chest', act: 0.5 },
  ],
  pose: (p, mode) => lowHighPose(p, mode),
  drawn: lowHighDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    for (const s of SIDES) {
      const c = LH_PULLEY(s);
      const pl = column(cv, c[0], c[2], c[1], [1, 0, -sign(s)]);
      cableLine(cv, pl, P.arms[s].h);
      handle(cv, P.arms[s].h, Z, 6);
    }
    if (view === 'front') {
      if (p > 0.9) cv.over.push(label(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), 'chin height', { dy: -14, anchor: 'middle' }));
      if (mode === 'bent' && p > 0.6) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
    } else {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'bent' && p > 0.6, 8));
      if (p < 0.1) cv.over.push(label(cv, A.h, mode === 'short' ? 'no stretch' : 'just behind the hips', { dx: -12, dy: 16, anchor: 'end', bad: mode === 'short' }));
    }
  },
  readouts: [{ ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 130 ? { text: 'turning into a press', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Set both pulleys at the bottom. Take the handles and step out into a split stance, arms down and a little behind your hips.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 8];
      },
    },
    {
      title: 'Sweep up',
      text: 'Sweep the handles up and together to about chin height, palms up and elbows softly bent. Squeeze.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower them back along the same arc for 3 seconds until your hands are just behind your hips.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'bent',
      label: 'Pressing it',
      looks: 'Your elbows bend more and more as the handles come up.',
      why: 'Bending the elbows turns the fly into a press, and the shoulders and triceps take the work.',
      fix: 'Set a soft bend in your elbows and keep it; only your shoulders move.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The handles stop in front of your thighs instead of coming back past your hips.',
      why: 'The upper chest gets its stretch at the bottom of the arc.',
      fix: 'Let your hands come back until they’re just behind your hips.',
    },
  ],
};

/* ---------- Incline Machine Press ---------- */

const IM_HIP: V3 = [0, 52, 0];
const IM_LEAN = -30;

function inclineMachinePose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.45 + 0.55 * p : p);
  const shrug = mode === 'shrug' ? q : 0;
  const t = trunk({ hip: IM_HIP, lean: IM_LEAN, nod: 6, protract: mix(-3, -1, q) + 5 * shrug, elev: 3 * shrug });
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    const sh = t.shoulder[s];
    // from just outside the upper chest, up and a little together, square to the back pad
    const low = add(sh, add(add(mul(F.f, 24), mul(F.u, -7)), mul(F.r, k * 17)));
    const high = add(sh, add(add(mul(F.f, 59.5), mul(F.u, 7)), mul(F.r, -k * 2)));
    return { hand: mix3(low, high, q), elbow: add(mul(F.u, -1), mul(F.r, k * 0.9)), palm: F.f };
  };
  const legOf = (s: Side) => leg(t, s, { foot: [46, 0, sign(s) * 18], knee: [1, 0.2, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

/** The levers' hubs, high behind the head and as far from the handles at the bottom as at the top. */
const IM_HUB = { y: 190, z: 40 };
/** a lever's end is this far above the middle of its handle */
const IM_DROP = 7;
const imLever = (hub: number, h: V3) => dist([hub, IM_HUB.y, IM_HUB.z], [h[0], h[1] + IM_DROP, Math.abs(h[2])]);
const [IM_LOW, IM_HIGH] = [0, 1].map((p) => inclineMachinePose(p, 'right').arms.R.h);
const IM_X = solve((x) => imLever(x, IM_LOW) - imLever(x, IM_HIGH), -120, 0);
const IM_LEVER = imLever(IM_X, IM_LOW);

/** The hands kept on levers of one length. */
const inclineMachineDrawn = (p: number, mode: string) =>
  onLever(inclineMachinePose(p, mode), [IM_X, IM_HUB.y - IM_DROP, 0], (h) => Math.sqrt(IM_LEVER ** 2 - (IM_HUB.z - Math.abs(h[2])) ** 2), (h) => Math.abs(h[2]));

export const inclineMachinePress: Demo = {
  id: 'incline-machine-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'upperChest', act: 0.86 },
    { m: 'frontDelt', act: 0.66 },
    { m: 'triceps', act: 0.5 },
  ],
  pose: (p, mode) => inclineMachinePose(p, mode),
  drawn: inclineMachineDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 80));
    const back = trunk({ hip: IM_HIP, lean: IM_LEAN });
    cv.push(-40, path('fd-pad', box(cv, [4, IM_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 34)));
    cv.push(-41, path('fd-pad', box(cv, madd(madd(IM_HIP, back.thorax.u, 30), back.thorax.f, -13), back.thorax.f, back.thorax.u, Z, 6.5, 70, 32)));
    post(cv, [-26, 0, 0], madd(madd(IM_HIP, back.thorax.u, 20), back.thorax.f, -16), 6);
    post(cv, [6, 0, 0], [6, IM_HIP[1] - 12, 0], 6);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      const k = sign(s);
      // each handle hangs from a lever that swings about a pivot high behind the head, on the machine's frame
      post(cv, [IM_X - 2, 0, k * 42], [IM_X - 2, 196, k * 42], 5, 'fd-eq2', -80);
      post(cv, [IM_X, IM_HUB.y, k * IM_HUB.z], madd(h, [0, 1, 0], IM_DROP), 3.2, 'fd-eq2', cv.depth(h) + 3);
      handle(cv, h, [0, 1, 0], 7);
    }
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'short' && p < 0.15) cv.over.push(label(cv, A.h, 'no stretch', { dx: 10, dy: -8, bad: true }));
      if (mode === 'shrug' && p > 0.7) cv.over.push(warn(cv, P.shoulder.R, 7));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 160 ? 'almost straight' : v < 90 ? 'chest stretched' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Sit so the handles start level with your upper chest, chest up and shoulder blades on the pad.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 4, q[1] - 14];
      },
    },
    {
      title: 'Press',
      text: 'Drive the handles up and slightly together until your arms are almost straight.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until your hands are just outside your chest and you feel the stretch.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] + 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The handles never come back to your chest.',
      why: 'The upper chest does its best work in the stretched half, which a short rep skips.',
      fix: 'Lower until your hands are just outside your chest, then press.',
    },
    {
      id: 'shrug',
      label: 'Shoulders rolling up',
      looks: 'Your shoulders lift and roll off the pad as you press.',
      why: 'The front delts and upper traps take over the end of the press.',
      fix: 'Keep your shoulder blades down and back on the pad for the whole rep.',
    },
  ],
};

/* ---------- Push-Ups and Diamond Push-Ups ---------- */

type Grip = 'wide' | 'diamond';
const PU_BALL = (s: Side): V3 => [-96, 0, sign(s) * 9];
const PU_FOOT = (s: Side) => footAngles(s, 68, 0);
const PU_ANKLE = ankleOver(PU_BALL('R'), PU_FOOT('R').dir, PU_FOOT('R').up);
const LEG = 85.4;

/** The body as a plank from the toes: the legs at `legDeg` above the floor, the trunk at `trunkDeg`. */
function plank(legDeg: number, trunkDeg: number, lumbar = 0): Trunk {
  const hip = madd([PU_ANKLE[0], PU_ANKLE[1], 0], dirAt(legDeg), LEG);
  return trunk({ hip, lean: 90 - trunkDeg, lumbar, nod: 16 });
}

function pushUpPose(grip: Grip, p: number, mode: string): Pose {
  const q = smooth(mode === 'half' ? 0.5 + 0.5 * p : p);
  const sag = mode === 'sag' ? 9 * Math.sin(Math.PI * Math.min(1, 0.4 + 0.6 * (1 - q))) : 0;
  const build = (deg: number) => plank(deg - sag, deg, -sag * 1.6);
  const shoulderY = (t: Trunk) => (t.shoulder.R[1] + t.shoulder.L[1]) / 2;
  const deg = solve((d) => shoulderY(build(d)) - mix(28, 64, q), 0, 40);
  const t = build(deg);
  // the hands stay where they were put: under the shoulders at the top
  const top = build(solve((d) => shoulderY(build(d)) - 64, 0, 40));
  const handX = (top.shoulder.R[0] + top.shoulder.L[0]) / 2 - (grip === 'diamond' ? 6 : 0);
  const spec = (s: Side) => {
    const k = sign(s);
    const flare = mode === 'flare';
    const elbow: V3 = grip === 'diamond' && !flare ? [-1, 0.4, 0.25 * k] : flare ? [-0.1, 0.4, k] : [-0.7, 0.5, k * 0.8];
    return { hand: [handX, 3.5, k * (grip === 'diamond' ? 5 : 29)] as V3, elbow, palm: [0, -1, 0] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: PU_BALL(s), ...PU_FOOT(s), knee: [0, -1, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

/** The toes bent flat on the floor, and the hands where the right form has them, whatever the hips do. */
function pushUpDrawn(grip: Grip, p: number, mode: string): Pose {
  const P = toesFlat(pushUpPose(grip, p, mode));
  const x = pushUpPose(grip, 1, 'right').arms.R.h[0];
  return handsBy(P, [x - P.arms.R.h[0], 0, 0]);
}

function makePushUp(grip: Grip): Demo {
  const diamond = grip === 'diamond';
  const at = (p: number, mode: string) => pushUpPose(grip, p, mode);
  return {
    id: diamond ? 'diamond-push-up' : 'push-up',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'top', label: 'From above', cam: CAMS.top },
    ],
    words: { ecc: 'Lower', conc: 'Push' },
    muscles: diamond
      ? [
          { m: 'triceps', act: 0.88 },
          { m: 'chest', act: 0.6 },
          { m: 'frontDelt', act: 0.5 },
          { m: 'abs', act: 0.35 },
        ]
      : [
          { m: 'chest', act: 0.86 },
          { m: 'frontDelt', act: 0.56 },
          { m: 'triceps', act: 0.55 },
          { m: 'abs', act: 0.35 },
        ],
    pose: at,
    drawn: (p, mode) => pushUpDrawn(grip, p, mode),
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [-30, 0, 0], 95));
      if (view === 'side') {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
        if (mode === 'sag' && p < 0.5) cv.over.push(warn(cv, P.hip, 8));
        if (p < 0.1 && mode !== 'sag') cv.over.push(label(cv, [P.shoulder.R[0], 0, 0], mode === 'half' ? 'chest high off the floor' : 'chest a fist from the floor', { dy: 14, anchor: 'middle', bad: mode === 'half' }));
      } else {
        if (mode === 'flare' && p < 0.4) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
        if (p > 0.9 && mode === 'right') cv.over.push(label(cv, P.arms.R.h, diamond ? 'hands together' : 'just outside the shoulders', { dx: 10, dy: 4 }));
      }
    },
    readouts: [{ ...bendRead, hint: (v) => (v > 160 ? 'arms straight' : v < 80 ? 'bottom' : '') }],
    steps: [
      {
        title: 'Plank',
        text: diamond
          ? 'Hands together under your chest, thumbs and index fingers touching, body in one straight line from head to heels.'
          : 'Hands a little wider than your shoulders, body in one straight line from head to heels.',
        at: startOf(T, 'top') + 0.2,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.hip);
          return [q[0], q[1] - 14];
        },
      },
      {
        title: 'Lower',
        text: diamond
          ? 'Lower for 3 seconds with your elbows close to your sides until your chest nears your hands.'
          : 'Lower for 3 seconds until your chest is a fist from the floor, elbows about 45° from your sides.',
        at: startOf(T, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 4, q[1] - 12];
        },
      },
      {
        title: 'Push',
        text: diamond ? 'Push up to straight arms. Raise your hands on a bench to make it easier.' : 'Push the floor away until your arms are straight, body still in one line.',
        at: startOf(T, 'conc') + 0.5,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.shoulder.R);
          return [q[0] + 4, q[1] - 14];
        },
      },
    ],
    mistakes: [
      {
        id: 'sag',
        label: 'Hips sagging',
        looks: 'Your hips drop toward the floor and your lower back arches.',
        why: 'It strains the lower back and takes the abs out of the plank.',
        fix: 'Squeeze your glutes and brace your abs so your body stays in one straight line.',
      },
      diamond
        ? {
            id: 'flare',
            label: 'Elbows flaring',
            looks: 'Your elbows splay out to the sides as you go down.',
            why: 'It moves the work from your triceps to your chest and strains the shoulders.',
            fix: 'Keep your elbows close to your sides, pointing back.',
          }
        : {
            id: 'half',
            label: 'Half reps',
            looks: 'Your chest stops well above the floor.',
            why: 'The chest does its best work in the bottom half, which a short rep skips.',
            fix: 'Lower until your chest is a fist from the floor; raise your hands on a bench if you can’t yet.',
          },
    ],
  };
}

export const pushUp = makePushUp('wide');
export const diamondPushUp = makePushUp('diamond');

/* ---------- Flat Dumbbell Fly ---------- */

const FLY_HIP: V3 = [0, 53, 0];

function flat(): Trunk {
  return trunk({ hip: FLY_HIP, lean: -90, thoracic: -6, protract: -2.5, nod: 4 });
}

function benchScene(cv: Canvas) {
  cv.push(-99, floor(cv, [0, 0, 0], 95));
  cv.push(-35, path('fd-pad', box(cv, [-18, 42, 0], [1, 0, 0], [0, 1, 0], Z, 112, 6.5, 28)));
  for (const x of [-60, 26]) post(cv, [x, 0, 0], [x, 39, 0], 6);
}

function flyPose(p: number, mode: string): Pose {
  const t = flat();
  const q = smooth(p);
  const spec = (s: Side) => {
    const k = sign(s);
    // an arc about the shoulder: over the chest, out to the sides level with the chest (deeper, for the mistake)
    const d = toward([0, mode === 'deep' ? -0.55 : -0.12, k], [0, 1, -0.18 * k], q);
    const reach = mode === 'bent' ? mix(42, 60, q) : 60;
    return { hand: madd(t.shoulder[s], norm(d), reach), elbow: [0.25, -0.5, k] as V3, palm: [0, 0, -k] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [FLY_HIP[0] + 46, 0, sign(s) * 30], ...footAngles(s, 0, 16), knee: [0.4, 1, 0.3 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const dumbbellFly: Demo = {
  id: 'dumbbell-fly',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Open', conc: 'Hug', pause: 'Stretch' },
  muscles: [
    { m: 'chest', act: 0.9 },
    { m: 'frontDelt', act: 0.45 },
  ],
  pose: (p, mode) => flyPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    benchScene(cv);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 14, r: 7.5 });
    if (view === 'front') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'bent' && p < 0.3, 8));
      if (p < 0.1) cv.over.push(label(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), mode === 'deep' ? 'below the bench' : 'level with the chest', { dy: -26, anchor: 'middle', bad: mode === 'deep' }));
    } else if (mode === 'deep' && p < 0.2) cv.over.push(warn(cv, P.shoulder.R, 7));
  },
  readouts: [{ ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 130 ? { text: 'turning into a press', bad: true } : v > 145 ? 'soft bend: good' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie back and press the dumbbells up over your chest, palms facing each other, elbows softly bent.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(mix3(P.arms.R.h, P.arms.L.h, 0.5));
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Open',
      text: 'Open your arms wide in an arc for 3 seconds until the dumbbells are about level with your chest and you feel the stretch.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] - 10];
      },
    },
    {
      title: 'Hug',
      text: 'Hug them back up over your chest with the same elbow angle.',
      at: startOf(SQUEEZE, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'bent',
      label: 'Pressing it',
      looks: 'Your elbows bend more as the dumbbells come down, then straighten on the way up.',
      why: 'If the elbow angle changes, it’s a press: the triceps join in and the chest stretches less.',
      fix: 'Keep the elbow angle fixed for the whole rep, and go lighter if you can’t.',
    },
    {
      id: 'deep',
      label: 'Too deep',
      looks: 'The dumbbells drop well below the bench.',
      why: 'Past chest level the stretch moves into the front of the shoulder joint.',
      fix: 'Stop when the dumbbells are about level with your chest.',
    },
  ],
};
