import { arms, footAngles, leg, pose, sign, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo } from '@/lib/formDemo/demo';
import { barbell, dumbbell } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mix3, norm, rot, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { rearm } from './redraw';

/**
 * Library demos (Phase 2, batch 2): the Barbell
 * Bent-Over Row and the One-Arm Dumbbell Row.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const torsoAngle = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;

/* ---------- Barbell Bent-Over Row ---------- */

const BR_HIP: V3 = [-16, 84, 0];
const BR_GRIP = 26;

function rowTrunk(p: number, mode: string): Trunk {
  const q = smooth(p);
  const rise = mode === 'upright' ? 26 * q : 0;
  return trunk({ hip: BR_HIP, lean: 50 - rise, nod: -22 + rise * 0.4, protract: mix(4, -3.5, q) });
}

function barRowPose(p: number, mode: string): Pose {
  const t = rowTrunk(p, mode);
  const q = smooth(mode === 'short' ? 0.6 * p : p);
  const F = t.thorax;
  const S = mix3(t.shoulder.R, t.shoulder.L, 0.5);
  // hanging under the shoulders, to the lower ribs
  const low = madd(S, [0, -1, 0], 60);
  const ribs = madd(madd(t.waist, F.u, 7), F.f, 13);
  const bar = mix3(low, ribs, q);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [bar[0], bar[1], k * BR_GRIP] as V3, elbow: [-1, 0.4, 0.45 * k] as V3, palm: [-0.2, -1, 0] as V3 };
  };
  const feet = (s: Side) => leg(t, s, { foot: [12, 0, sign(s) * 15], ...footAngles(s, 0, 10), knee: [1, 0, 0.12 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: feet('R'), L: feet('L') });
}

const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

export const barbellRow: Demo = {
  id: 'barbell-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Row' },
  muscles: [
    { m: 'midBack', act: 0.85 },
    { m: 'lats', act: 0.78 },
    { m: 'rearDelt', act: 0.6 },
    { m: 'lowerBack', act: 0.5 },
    { m: 'biceps', act: 0.45 },
  ],
  pose: (p, mode) => barRowPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(barRowPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'upright' && p > 0.5) cv.over.push(warn(cv, P.neck, 7));
      if (p > 0.9) cv.over.push(label(cv, barOf(P), mode === 'short' ? 'short of the body' : 'lower ribs', { dx: 10, dy: 10, bad: mode === 'short' }));
    }
  },
  readouts: [
    { label: 'Torso from upright', value: torsoAngle, hint: (v) => (v < 32 ? { text: 'too upright', bad: true } : v > 42 ? 'about 45° or lower: good' : '') },
    { label: 'Elbow bend', value: elbowBend },
  ],
  steps: [
    {
      title: 'Hinge',
      text: 'Hold the bar just outside your legs, knees soft, and hinge until your torso is about 45° or lower with a flat back.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] - 6, q[1] - 14];
      },
    },
    {
      title: 'Row',
      text: 'Pull the bar to your lower ribs, elbows about 45° from your body, without your torso rising.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 4, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to straight arms, letting your shoulder blades spread.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] + 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'upright',
      label: 'Standing up',
      looks: 'Your torso rises on every rep until you’re rowing almost upright.',
      why: 'It turns the row into a shrug, and your hips do some of the lifting.',
      fix: 'Hold the same hinge for the whole set; take weight off if you can’t.',
    },
    {
      id: 'short',
      label: 'Stopping short',
      looks: 'The bar stops halfway and never reaches your body.',
      why: 'The upper back does its hardest work in the last few centimetres.',
      fix: 'Pull until the bar touches your lower ribs.',
    },
  ],
};

/* ---------- One-Arm Dumbbell Row ---------- */

const DR_HIP: V3 = [-8, 91, 0];
const BENCH_Y = 44;

function dbRowPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.35 + 0.65 * p : p);
  const t = trunk({ hip: DR_HIP, lean: 80, nod: -22, protract: { R: mix(6, -4, q), L: 0 } });
  const F = t.thorax;
  const sh = t.shoulder.R;
  // the dumbbell hangs under the shoulder, then comes up to the hip
  const low = madd(madd(sh, [0, -1, 0], 60), F.r, 1);
  const flare = mode === 'flare';
  const high = madd(madd(madd(t.waist, F.u, flare ? 18 : 4), F.r, flare ? 20 : 15), F.f, 8);
  const hand = mix3(low, high, q);
  const right = { hand, elbow: flare ? ([0, 0.2, 1] as V3) : ([-1, 0.5, 0.15] as V3), palm: flare ? ([-1, 0, 0] as V3) : ([0, 0, -1] as V3) };
  const left = { hand: [44, BENCH_Y + 3, -14] as V3, elbow: [-0.3, 0, -1] as V3, palm: [0, -1, 0] as V3 };
  const legs = {
    R: leg(t, 'R', { foot: [6, 0, 24], ...footAngles('R', 0, 10), knee: [1, 0, 0.3] }),
    // the left knee on the bench under the hip, the shin flat along it
    L: leg(t, 'L', { ankle: [-50, BENCH_Y + 8, -10], dir: norm([-0.3, -1, 0]), up: [-1, 0.3, 0], knee: [0, -1, 0] }),
  };
  return pose(t, arms(t, right, left), legs);
}

/** "Elbow flared": the upper arm goes out to the side and the dumbbell hangs under the elbow. */
function dbRowDrawn(p: number, mode: string): Pose {
  const P = dbRowPose(p, mode);
  if (mode !== 'flare') return P;
  const q = smooth(p);
  const low = dbRowPose(0, mode).arms.R.h;
  const hand = mix3(low, add(P.shoulder.R, [-4, -20, 23]), q);
  return rearm(P, 'R', { hand, elbow: mix3([-0.6, 0.2, 1], [0, 0.35, 1], q), palm: P.arms.R.palm });
}

export const dumbbellRow: Demo = {
  id: 'dumbbell-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  words: { ecc: 'Lower', conc: 'Row' },
  muscles: [
    { m: 'lats', act: 0.88 },
    { m: 'midBack', act: 0.72 },
    { m: 'rearDelt', act: 0.5 },
    { m: 'biceps', act: 0.45 },
  ],
  pose: (p, mode) => dbRowPose(p, mode),
  drawn: dbRowDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    cv.push(-35, path('fd-pad', box(cv, [0, BENCH_Y - 3.5, -12], [1, 0, 0], [0, 1, 0], Z, 112, 6.5, 28)));
    for (const x of [-46, 46]) cv.push(-36, path('fd-eq2', box(cv, [x, (BENCH_Y - 7) / 2, -12], [1, 0, 0], [0, 1, 0], Z, 5, BENCH_Y - 7, 22)));
    const A = P.arms.R;
    dumbbell(cv, A.h, rot(norm(sub(A.h, A.e)), Z, 90), { half: 14, r: 7.5 });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(dbRowDrawn(i / 16, mode).arms.R.h);
      cv.over.push(track(cv, pts));
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (p < 0.12) cv.over.push(label(cv, A.h, mode === 'short' ? 'no stretch' : 'shoulder blade stretched', { dx: 12, dy: 18, bad: mode === 'short' }));
    } else if (mode === 'flare' && p > 0.6) cv.over.push(warn(cv, A.e, 6.5));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 160 ? 'arm straight' : v >= 85 ? '' : mode === 'flare' ? { text: 'elbow out to the side', bad: true } : 'at the hip') }],
  steps: [
    {
      title: 'Set up',
      text: 'Put one hand and the same-side knee on a bench, the other foot on the floor, back flat and about level.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Row',
      text: 'Pull the dumbbell toward your hip with your elbow close to your body, until your elbow passes your back.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 2, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds and let the dumbbell hang until your shoulder blade stretches forward. Do all the reps, then switch sides.',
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
      id: 'short',
      label: 'No stretch',
      looks: 'The dumbbell never hangs all the way down between reps.',
      why: 'The lats get their stretch at the bottom, which a short rep skips.',
      fix: 'Let your arm hang straight and your shoulder blade drift forward before each rep.',
    },
    {
      id: 'flare',
      label: 'Elbow flared',
      looks: 'Your elbow swings out wide and the dumbbell comes up toward your chest.',
      why: 'That moves the row onto your rear delt and upper back instead of your lats.',
      fix: 'Keep your elbow close to your side and pull toward your hip.',
    },
  ],
};
