import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, guide, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, cableLine, column, dumbbell, post } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, mix3, smooth, solve, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { legDirs, toward } from './limbs';
import { carried, handsBy, toesFlat } from './redraw';

/**
 * Library demos (Phase 2, batch 3): the Goblet Squat,
 * Stiff-Leg Deadlift, Barbell Glute Bridge and the Cable Glute Kickback.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const torsoAngle = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;
const BAR = { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] as [number, number, number][] };

/* ---------- Goblet Squat ---------- */

const GS_BALL_X = 10;
const GS_FOOT = 22;
const GS_TOE_OUT = 24;
const GS_MID_X = 3.5;

/** The dumbbell held upright against the chest, just under the chin. */
const bellOf = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.u, -16), t.thorax.f, 17);
/** As drawn: standing in front of the chest, in line with it. */
const bellAt = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.u, -14), t.thorax.f, 26);

function gobletPose(p: number, mode: string): Pose {
  const d = 1 - p;
  const heels = mode === 'heels' ? sstep(0.4, 1, d) : 0;
  const hip: V3 = [mix(-2.5, -15, Math.pow(d, 0.9)) + 7 * heels, mix(STAND_HIP - 0.3, 43, d), 0];
  const build = (lean: number) => trunk({ hip, lean, nod: -0.3 * lean });
  // the bell stays over the middle of the foot (or drifts forward when the heels come up)
  const lean = solve((l) => bellOf(build(l))[0] - (GS_MID_X + 8 + 6 * heels), -10, 70);
  const t = build(lean);
  const bell = bellOf(t);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [bell[0] - 2, bell[1] + 6, k * 5] as V3, elbow: [0.2, -1, 0.35 * k] as V3, palm: [0, 1, 0] as V3 };
  };
  const foot = (s: Side) => {
    const f = footAngles(s, 14 * heels, GS_TOE_OUT);
    return leg(t, s, { foot: [GS_BALL_X, 0, sign(s) * GS_FOOT], ...f, knee: footAngles(s, 0, GS_TOE_OUT).dir });
  };
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

const drawnGoblet = (p: number, mode: string): Pose => {
  const P = gobletPose(p, mode);
  return handsBy(toesFlat(P), sub(madd(bellAt(P), P.thorax.u, 8), madd(bellOf(P), [0, 1, 0], 6)));
};

export const gobletSquat: Demo = {
  id: 'goblet-squat',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Sit', conc: 'Stand' },
  muscles: [
    { m: 'quads', act: 0.88 },
    { m: 'glutes', act: 0.65 },
    { m: 'adductors', act: 0.45 },
    { m: 'abs', act: 0.3 },
  ],
  pose: (p, mode) => gobletPose(p, mode),
  drawn: drawnGoblet,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    dumbbell(cv, bellAt(P), P.thorax.u, { half: 15, r: 9 });
    if (view === 'side') {
      cv.over.push(guide(cv, [GS_MID_X, 0, 0], [GS_MID_X, 160, 0], mode === 'heels' && p < 0.4));
      const L = P.legs.R;
      cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), false, 9));
      if (mode === 'heels' && p < 0.3) cv.over.push(warn(cv, P.legs.R.heel, 6));
    } else if (p < 0.08 && mode === 'right') cv.over.push(label(cv, P.legs.L.knee, 'elbows inside the knees', { dx: 10, dy: 6 }));
  },
  readouts: [
    { label: 'Knee bend', value: kneeAngle, hint: (v) => (v < 80 ? 'deep' : v > 165 ? 'standing' : '') },
    { label: 'Torso from upright', value: torsoAngle },
  ],
  steps: [
    {
      title: 'Hold',
      text: 'Hold one dumbbell or kettlebell upright at your chest, feet a little wider than your hips, toes turned out.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(bellAt(P));
        return [q[0] + 12, q[1] - 4];
      },
    },
    {
      title: 'Sit',
      text: 'Sit down between your heels for 3 seconds, as deep as you can with an upright torso, elbows inside your knees.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1] - 4];
      },
    },
    {
      title: 'Stand',
      text: 'Stand up through your whole foot.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'heels',
      label: 'Heels lifting',
      looks: 'Your heels come off the floor at the bottom and you tip onto your toes.',
      why: 'Your balance goes and the knees take the load the hips should share.',
      fix: 'Sit back between your heels and keep your whole foot down; stop where you still can.',
    },
  ],
};

/* ---------- Stiff-Leg Deadlift ---------- */

const SL_BALL_X = 12;
const SL_FOOT = 13;

function stiffLegPose(p: number, mode: string): Pose {
  const d = smooth(1 - p);
  const sq = mode === 'squat' ? d : 0;
  const hip: V3 = [mix(-3, -30, d) + 10 * sq, mix(STAND_HIP - 0.8, 87.5, d) - 16 * sq, 0];
  const t = trunk({ hip, lean: mix(0, 76, d) - 22 * sq, lumbar: mode === 'round' ? 26 * sstep(0.4, 1, d) : 0, nod: mix(-2, -34, d) });
  const spec = (s: Side) => {
    const k = sign(s);
    const sh = t.shoulder[s];
    // the bar hangs from straight arms, drawn back toward the shins
    const back = 8 * d;
    const drop = Math.sqrt(61 * 61 - back * back - 9);
    return { hand: [sh[0] - back, sh[1] - drop, k * 21] as V3, elbow: [-1, 0, 0.2 * k] as V3, palm: [-1, 0, 0] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [SL_BALL_X, 0, sign(s) * SL_FOOT], ...footAngles(s, 0, 6), knee: [1, 0, 0.05 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

export const stiffLegDeadlift: Demo = {
  id: 'stiff-leg-deadlift',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Hinge', conc: 'Stand' },
  muscles: [
    { m: 'hamstrings', act: 0.9 },
    { m: 'glutes', act: 0.7 },
    { m: 'lowerBack', act: 0.68 },
  ],
  pose: (p, mode) => stiffLegPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 90));
    barbell(cv, barOf(P), Z, BAR);
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(stiffLegPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const L = P.legs.R;
      cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, kneeAngle(P), mode === 'squat' && p < 0.3, 9));
      if (mode === 'round' && p < 0.3) cv.over.push(warn(cv, P.waist, 8));
    }
  },
  readouts: [
    { label: 'Knee bend', value: kneeAngle, hint: (v, mode) => (mode === 'squat' && v < 150 ? { text: 'knees bending', bad: true } : v > 160 ? 'nearly straight' : '') },
    { label: 'Torso from upright', value: torsoAngle },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Stand with the bar in your hands, feet under your hips, knees nearly straight and fixed there.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 10, q[1]];
      },
    },
    {
      title: 'Hinge',
      text: 'Push your hips back and lower the bar down the front of your legs for 3 seconds, as far as your hamstrings allow with a flat back.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 12, q[1] - 6];
      },
    },
    {
      title: 'Stand',
      text: 'Drive your hips forward to stand tall.',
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
      looks: 'Your lower back rounds to get the bar lower.',
      why: 'The stretch comes from your spine instead of your hamstrings, and the load goes with it.',
      fix: 'Stop where your back starts to round; that’s your range for now.',
    },
    {
      id: 'squat',
      label: 'Knees bending',
      looks: 'Your knees bend and your hips sink as the bar goes down.',
      why: 'Bent knees take the stretch off your hamstrings and turn it into a different lift.',
      fix: 'Fix your knees nearly straight at the start and keep them there.',
    },
  ],
};

/* ---------- Barbell Glute Bridge ---------- */

const GB_SHOULDER: V3 = [-48, 13, 0];
const GB_BALL = (s: Side): V3 => [60, 0, sign(s) * 16];
const GB_TEMPO: Tempo = [
  ['ecc', 2],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 1],
];

function bridgePose(p: number, mode: string, full = 31): Pose {
  const q = smooth(p);
  // the hips rise until the body is a straight line from the knees to the shoulders
  const a = mix(0, mode === 'half' ? 15 : full, q);
  const arch = mode === 'arch' ? sstep(0.5, 1, q) : 0;
  const make = (hip: V3) => trunk({ hip, lean: -90 - a, lumbar: -22 * arch, nod: 4 + a * 0.6 });
  const probe = make([0, 0, 0]);
  const mid = mix3(probe.shoulder.R, probe.shoulder.L, 0.5);
  const t = make(sub(GB_SHOULDER, mid));
  const bar = madd(t.hip, t.pelvis.f, 13);
  const spec = (s: Side) => ({ hand: [bar[0], bar[1] + 2, sign(s) * 32] as V3, elbow: [0, -0.2, sign(s)] as V3, palm: [0, -1, 0] as V3 });
  const foot = (s: Side) => leg(t, s, { foot: GB_BALL(s), ...footAngles(s, 0, 8), knee: [0.3, 1, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

const hipLine = (P: Pose) => {
  const sh = mix3(P.shoulder.R, P.shoulder.L, 0.5);
  return angleAt(sh, P.hip, P.legs.R.knee);
};

export const barbellGluteBridge: Demo = {
  id: 'barbell-glute-bridge',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: GB_TEMPO,
  words: { ecc: 'Lower', conc: 'Drive', top: 'Squeeze' },
  muscles: [
    { m: 'glutes', act: 0.9 },
    { m: 'hamstrings', act: 0.45 },
    { m: 'adductors', act: 0.3 },
  ],
  pose: (p, mode) => bridgePose(p, mode),
  // (as drawn, the hips stop where the line from the knees to the shoulders is straight)
  drawn: (p, mode) => bridgePose(p, mode, 23),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 85));
    barbell(cv, madd(P.hip, P.pelvis.f, 13), Z, BAR);
    if (view === 'side') {
      const sh = mix3(P.shoulder.R, P.shoulder.L, 0.5);
      if (p > 0.9) cv.over.push(guide(cv, sh, P.legs.R.knee, mode === 'half'));
      if (mode === 'arch' && p > 0.6) cv.over.push(warn(cv, P.waist, 8));
      if (p > 0.95) cv.over.push(label(cv, P.legs.R.knee, mode === 'half' ? 'hips low' : 'knees to shoulders in one line', { dy: -30, anchor: 'middle', bad: mode === 'half' }));
    }
  },
  readouts: [{ label: 'Hips', value: hipLine, hint: (v) => (v > 168 ? 'straight line' : v < 130 ? 'on the floor' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie on the floor with the bar padded across your hips, knees bent and feet flat.',
      at: startOf(GB_TEMPO, 'pause') + 0.2,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Drive',
      text: 'Drive your hips up until your body is a straight line from your knees to your shoulders, and squeeze your glutes.',
      at: startOf(GB_TEMPO, 'top') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0], q[1] - 18];
      },
    },
    {
      title: 'Lower',
      text: 'Lower your hips back to the floor under control.',
      at: 1,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 4, q[1] + 12];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Hips stopping low',
      looks: 'Your hips stop below the line from your knees to your shoulders.',
      why: 'The glutes work hardest at full hip extension, the part a low bridge skips.',
      fix: 'Drive up until your hips are level with that line, then squeeze.',
    },
    {
      id: 'arch',
      label: 'Arching the back',
      looks: 'At the top your ribs flare and your lower back arches to push the hips higher.',
      why: 'The lower back takes over the top of the rep.',
      fix: 'Tuck your chin and ribs down and finish the rep with your glutes, not your back.',
    },
  ],
};

/* ---------- Cable Glute Kickback ---------- */

const CK_HIP: V3 = [-6, 90, 0];
const CK_LEAN = 42;
/** The pulley is in front, on the frame: the cable has to pull the leg forward for the kick to work against it. */
const CK_PULLEY: V3 = [44, 10, 0];
/** The standing foot is on a low step, so the other can swing through without touching the floor. */
const CK_STEP = 8;

function kickbackPose(p: number, mode: string, eased = false): Pose {
  const q = smooth(p);
  const arch = mode === 'arch' ? sstep(0.4, 1, q) : 0;
  const t = trunk({ hip: CK_HIP, lean: CK_LEAN - 14 * arch, lumbar: -18 * arch, nod: -10 });
  // the working leg from just in front of the hip to fully extended behind (past the line, for the mistake: `eased`, it goes there little by little)
  const past = eased ? arch : arch ? 1 : 0;
  const thigh = toward([0.3, -1, 0.05], mix3([-0.72, -0.7, 0.08], [-0.92, -0.4, 0.08], past), q);
  const shin = toward([0.05, -1, 0], mix3([-0.66, -0.75, 0.05], [-0.85, -0.5, 0.05], past), q);
  const legs = {
    R: leg(t, 'R', legDirs(t, 'R', thigh, shin)),
    L: leg(t, 'L', { foot: [10, 0, -11], ...footAngles('L', 0, 6), knee: [1, 0, -0.05] }),
  };
  const grip = (s: Side): V3 => [36, 108, sign(s) * 22];
  const spec = (s: Side) => ({ hand: grip(s), elbow: [0, -1, 0.5 * sign(s)] as V3, palm: [0, 0, -sign(s)] as V3 });
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

const drawnKickback = (p: number, mode: string): Pose => carried(kickbackPose(p, mode, true), [0, CK_STEP, 0], true);

export const cableGluteKickback: Demo = {
  id: 'cable-glute-kickback',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  words: { ecc: 'Return', conc: 'Kick back', top: 'Squeeze' },
  muscles: [
    { m: 'glutes', act: 0.9 },
    { m: 'hamstrings', act: 0.45 },
  ],
  pose: (p, mode) => kickbackPose(p, mode),
  drawn: drawnKickback,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 90));
    // the machine's frame in front, held with both hands
    for (const s of SIDES) post(cv, [38, 0, sign(s) * 22], [38, 150, sign(s) * 22], 6, 'fd-eq2', -60);
    const pl = column(cv, CK_PULLEY[0], CK_PULLEY[2], CK_PULLEY[1], [-4, 0, 0], 150);
    cv.push(-30, path('fd-eq', box(cv, [3, CK_STEP / 2, -11], [1, 0, 0], [0, 1, 0], Z, 34, CK_STEP, 18)));
    cableLine(cv, pl, P.legs.R.ankle);
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 12; i++) pts.push(drawnKickback(i / 12, mode).legs.R.ankle);
      cv.over.push(track(cv, pts));
      if (mode === 'arch' && p > 0.6) cv.over.push(warn(cv, P.waist, 8));
      if (p > 0.95 && mode !== 'arch') cv.over.push(label(cv, P.legs.R.knee, 'hip fully extended', { dx: -8, dy: -12, anchor: 'end' }));
    }
  },
  readouts: [
    {
      label: 'Hip from straight',
      value: (P) => angleAt(P.neck, P.hip, P.legs.R.knee),
      // (arched past straight, the angle falls again: that isn't the start)
      hint: (v, mode) => (v > 160 ? 'fully extended' : v < 140 && mode !== 'arch' ? 'start' : ''),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Strap a cuff to one ankle at a low pulley and lean onto the machine, hips slightly bent.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] + 10, q[1]];
      },
    },
    {
      title: 'Kick back',
      text: 'Kick the leg back and slightly out until your hip is fully extended, without arching your lower back. Squeeze.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Return',
      text: 'Return slowly for 3 seconds. Do all the reps, then switch legs: both make one set.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] - 12, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'arch',
      label: 'Arching the back',
      looks: 'Your lower back arches and your chest lifts as the leg goes higher.',
      why: 'The extra height comes from your spine, not your hip, so the glute does less.',
      fix: 'Stop when your hip is fully extended; keep your ribs down and your back still.',
    },
  ],
};
