import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, CAMS, floor, guide, label, track, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo } from '@/lib/formDemo/demo';
import { cableLine, column, dumbbell, handle } from '@/lib/formDemo/kit';
import { angleBetween, DEG, madd, mix, rot, smooth, solve, sub, type V3 } from '@/lib/formDemo/math';
import { barOf, benchLegs, elbowBend, flatBench, inclineBench, lying, midShoulders, SQUEEZE, torsoAngle, UP, Z } from './libraryBatch4Kit';
import { dirAt, toward } from './limbs';

/**
 * Library demos (Phase 2, batch 4): the Incline
 * Dumbbell Fly, High-to-Low Cable Fly, Dumbbell Pullover, Dumbbell Front
 * Raise and Bent-Over Dumbbell Reverse Fly.
 */

const bendRead = { label: 'Elbow bend', value: elbowBend };

/* ---------- Incline Dumbbell Fly ---------- */

const IF_HIP: V3 = [0, 50, 0];
const IF_INCLINE = 30;

function inclineFlyPose(p: number, mode: string): Pose {
  const t = lying(IF_INCLINE, IF_HIP);
  const q = smooth(p);
  const spec = (s: Side) => {
    const k = sign(s);
    // an arc about the shoulder, straight out to the sides from over the upper chest
    const d = toward([0.05, mode === 'deep' ? -0.62 : -0.14, k], [0.05, 1, -0.18 * k], q);
    const reach = mode === 'bent' ? mix(41, 60, q) : 60;
    return { hand: madd(t.shoulder[s], d, reach), elbow: [0.25, -0.5, k] as V3, palm: [0, 0, -k] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), benchLegs(t, IF_HIP));
}

export const inclineDumbbellFly: Demo = {
  id: 'incline-dumbbell-fly',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Open', conc: 'Hug', pause: 'Stretch' },
  muscles: [
    { m: 'upperChest', act: 0.76 },
    { m: 'frontDelt', act: 0.45 },
  ],
  pose: (p, mode) => inclineFlyPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    inclineBench(cv, IF_INCLINE, IF_HIP);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 14, r: 7.5 });
    if (view === 'front') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'bent' && p < 0.3, 8));
      if (p < 0.1) cv.over.push(label(cv, P.head, mode === 'deep' ? 'below the shoulders' : mode === 'bent' ? 'less stretch' : 'upper chest stretched', { dy: -18, anchor: 'middle', bad: mode !== 'right' }));
    } else if (mode === 'deep' && p < 0.3) cv.over.push(warn(cv, P.shoulder.R, 7));
  },
  readouts: [{ ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 130 ? { text: 'turning into a press', bad: true } : v > 145 ? 'soft bend: good' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie on a 30° bench with the dumbbells over your upper chest, palms facing each other, elbows soft.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Open',
      text: 'Open your arms wide in an arc for 3 seconds until you feel your upper chest stretch.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 6, q[1] - 12];
      },
    },
    {
      title: 'Hug',
      text: 'Bring them back up along the same arc, with the same elbow angle.',
      at: startOf(SQUEEZE, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 14, q[1] - 6];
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
      looks: 'The dumbbells drop well below your shoulders.',
      why: 'Past the stretch in your chest, the pull moves onto the front of the shoulder joint.',
      fix: 'Stop as soon as you feel your upper chest stretch, with the dumbbells about level with your shoulders.',
    },
  ],
};

/* ---------- High-to-Low Cable Fly ---------- */

const HL_HIP: V3 = [-4, 89, 0];
const HL_PULLEY = (s: Side): V3 => [-34, 204, sign(s) * 66];

function highLowPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.4 + 0.6 * p : p);
  const t = trunk({ hip: HL_HIP, lean: 15, nod: -8, protract: mix(-2.5, 1.5, q) });
  const spec = (s: Side) => {
    const k = sign(s);
    // from up and out beside the head, on an arc down and in to the front of the hips
    const d = toward([-0.05, 0.3, k], [0.42, -1, -0.2 * k], q);
    const reach = mode === 'bent' ? mix(58.5, 38, q) : 58.5;
    return { hand: madd(t.shoulder[s], d, reach), elbow: toward([-0.6, -0.4, 0.2 * k], [-0.5, 0.2, k], q), palm: toward([1, -0.3, 0], [0, -0.2, -k], q) };
  };
  const legs = {
    R: leg(t, 'R', { foot: [26, 0, 12], ...footAngles('R', 0, 6), knee: [1, 0, 0.05] }),
    L: leg(t, 'L', { foot: [-22, 0, -12], ...footAngles('L', 24, 6), knee: [1, 0, -0.05] }),
  };
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

export const highToLowCableFly: Demo = {
  id: 'high-to-low-cable-fly',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Open', conc: 'Sweep down', top: 'Squeeze', pause: 'Stretch' },
  muscles: [
    { m: 'lowerChest', act: 0.82 },
    { m: 'frontDelt', act: 0.25 },
  ],
  pose: (p, mode) => highLowPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    for (const s of SIDES) {
      const c = HL_PULLEY(s);
      const pl = column(cv, c[0], c[2], c[1], [1, 0, -sign(s)]);
      cableLine(cv, pl, P.arms[s].h);
      handle(cv, P.arms[s].h, [1, 0, 0], 6);
    }
    if (view === 'front') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'bent' && p > 0.6, 8));
      if (p > 0.9) cv.over.push(label(cv, barOf(P), mode === 'bent' ? 'elbows folded' : 'in front of the hips', { dy: 18, anchor: 'middle', bad: mode === 'bent' }));
      if (mode === 'short' && p < 0.12) cv.over.push(label(cv, P.head, 'no stretch', { dy: -20, anchor: 'middle', bad: true }));
    }
  },
  readouts: [{ ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 130 ? { text: 'turning into a press', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Set both pulleys above head height. Take the handles, step forward into a split stance and lean slightly forward, elbows soft.',
      at: startOf(SQUEEZE, 'pause') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0], q[1] - 18];
      },
    },
    {
      title: 'Sweep down',
      text: 'Bring the handles down and together in front of your hips, and squeeze your lower chest.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 14, q[1] + 2];
      },
    },
    {
      title: 'Open',
      text: 'Let your arms open back up and out for 3 seconds until you feel your chest stretch.',
      at: startOf(SQUEEZE, 'pause') + 0.8,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 2, q[1] + 14];
      },
    },
  ],
  mistakes: [
    {
      id: 'bent',
      label: 'Pressing it',
      looks: 'Your elbows bend more and more as the handles come down.',
      why: 'Bending the elbows turns the fly into a press-down, and your triceps and shoulders take the work.',
      fix: 'Set a soft bend in your elbows and keep it; only your shoulders move.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The handles stop at chest height on the way up instead of opening wide.',
      why: 'The lower chest gets its stretch with your arms up and out, which a short rep skips.',
      fix: 'Let your arms open until your hands are about level with your head, going lighter if you need to.',
    },
  ],
};

/* ---------- Dumbbell Pullover ---------- */

const PO_HIP: V3 = [0, 53, 0];

/** The arms' angle from straight up over the shoulders back toward the floor behind the head, 0–100°. */
const overhead = (P: Pose) => Math.max(0, 90 - angleBetween(sub(barOf(P), midShoulders(P)), [-1, 0, 0]));

function pulloverPose(p: number, mode: string, tucked = 41): Pose {
  const q = smooth(p);
  const arch = mode === 'arch' ? 1 - q : 0;
  // ribs flaring: the shoulders and hips stay on the bench and the lower back lifts off it
  const trunkAt = (a: number, thoracic: number) => trunk({ hip: PO_HIP, lean: -90 + 30 * a, lumbar: -22 * a, thoracic, protract: mix(1, -2, q), nod: 4 + 10 * a });
  const level = midShoulders(trunkAt(0, -6))[1];
  const t = trunkAt(arch, arch ? solve((th) => midShoulders(trunkAt(arch, th))[1] - level, -50, 0) : -6);
  const S = midShoulders(t);
  const bent = mode === 'bent';
  // over the chest, back in an arc to about level with the bench behind the head
  const d = dirAt(mix(176, 82, q));
  const reach = bent ? mix(tucked, 57, q) : 57;
  const hc = madd(S, d, reach);
  const spec = (s: Side) => {
    const k = sign(s);
    const back = rot(d, Z, -90);
    return { hand: [hc[0], hc[1], k * 4] as V3, elbow: [back[0], back[1], k * 0.9] as V3, palm: d, crease: [-back[0], -back[1], 0] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), benchLegs(t, PO_HIP));
}

/** The elbows bend a little less, so the dumbbell clears the head. */
const pulloverDrawn = (p: number, mode: string) => pulloverPose(p, mode, 48.5);

export const dumbbellPullover: Demo = {
  id: 'dumbbell-pullover',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Lower', conc: 'Pull', pause: 'Stretch' },
  muscles: [
    { m: 'chest', act: 0.6 },
    { m: 'lats', act: 0.55 },
    { m: 'tricepsLong', act: 0.35 },
  ],
  pose: (p, mode) => pulloverPose(p, mode),
  drawn: pulloverDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    flatBench(cv);
    const h = barOf(P);
    // held upright by its top plate: the rest of it hangs back toward the lifter
    const d = sub(h, midShoulders(P));
    dumbbell(cv, madd(h, d, -7 / Math.hypot(d[0], d[1], d[2])), d, { half: 15, r: 8.5 });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(pulloverDrawn(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'bent' && p < 0.4, 8));
      if (mode === 'arch' && p < 0.5) cv.over.push(warn(cv, madd(P.waist, P.lumbar.f, -4), 8));
      if (p < 0.1 && mode === 'right') cv.over.push(label(cv, h, 'behind the head', { dx: -9, dy: 32 }));
    }
  },
  readouts: [
    { ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 130 ? { text: 'elbows doing the work', bad: true } : 'fixed: good') },
    { label: 'Arms back', value: overhead, hint: (v) => (v > 75 ? 'full stretch' : v < 15 ? 'over the chest' : '') },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Lie on a bench and hold one dumbbell over your chest with both hands cupped under its top plate, elbows slightly bent.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] + 18, q[1]];
      },
    },
    {
      title: 'Lower',
      text: 'Lower it back behind your head in an arc for 3 seconds until you feel a stretch through your chest and lats. Ribs down.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Pull',
      text: 'Pull it back over your chest along the same arc, without changing the angle of your elbows.',
      at: startOf(SQUEEZE, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 16, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'bent',
      label: 'Bending the elbows',
      looks: 'Your elbows fold as the dumbbell goes back, then straighten to lift it.',
      why: 'That’s a triceps extension: the chest and lats get less stretch and less work.',
      fix: 'Set a slight bend and hold it; the arc comes only from your shoulders.',
    },
    {
      id: 'arch',
      label: 'Ribs flaring',
      looks: 'Your lower back arches up off the bench as the dumbbell goes back.',
      why: 'The reach comes from your spine instead of your shoulders, so your chest and lats stretch less.',
      fix: 'Keep your ribs down and stop where the stretch stops, with a lighter dumbbell if you need to.',
    },
  ],
};

/* ---------- Dumbbell Front Raise ---------- */

const armLift = (P: Pose) => {
  const d = sub(P.arms.R.h, P.arms.R.s);
  return Math.asin(Math.max(-1, Math.min(1, d[1] / Math.hypot(d[0], d[1], d[2])))) / DEG;
};

function frontRaisePose(p: number, mode: string): Pose {
  const q = smooth(p);
  const rock = mode === 'swing' ? Math.sin(Math.PI * Math.min(1, q * 1.15)) : 0;
  const t = trunk({ hip: [4 * rock, STAND_HIP - 1.2, 0], lean: 2 - 15 * rock, lumbar: -8 * rock, nod: -2 + 8 * rock, elev: mode === 'high' ? 2.5 * q : 0 });
  const spec = (s: Side) => {
    const k = sign(s);
    const a = mix(-78, mode === 'high' ? 38 : 0, q);
    return { hand: madd(t.shoulder[s], dirAt(a, -0.02 * k), 60.3), elbow: [-0.3, -0.2, k] as V3, palm: rot([-0.2, -1, 0], Z, a), crease: [0.4, 1, 0.3 * k] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const dumbbellFrontRaise: Demo = {
  id: 'dumbbell-front-raise',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Lower', conc: 'Raise', top: 'Pause' },
  muscles: [
    { m: 'frontDelt', act: 0.82 },
    { m: 'upperChest', act: 0.35 },
    { m: 'upperTraps', act: 0.3 },
  ],
  pose: (p, mode) => frontRaisePose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 75));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 13, r: 6.5 });
    if (view === 'side') {
      const S = P.shoulder.R;
      const high = mode === 'high' && p > 0.6;
      cv.over.push(guide(cv, S, [S[0] + 74, S[1], S[2]], high));
      if (p > 0.7) cv.over.push(label(cv, [S[0] + 74, S[1], S[2]], high ? 'too high' : 'shoulder height', { dx: 8, dy: 17, anchor: 'end', bad: high }));
      if (mode === 'swing' && p > 0.15 && p < 0.9) cv.over.push(warn(cv, P.waist, 8));
    } else if (mode === 'high' && p > 0.6) for (const s of SIDES) cv.over.push(warn(cv, madd(P.shoulder[s], UP, 4), 6));
  },
  readouts: [
    {
      label: 'Arms',
      value: armLift,
      show: (v) => (Math.abs(v) <= 4 ? 'Level' : `${Math.abs(Math.round(v))}° ${v < 0 ? 'below' : 'above'}`),
      hint: (v) => (v > 12 ? { text: 'above shoulder height', bad: true } : v > -8 ? 'shoulder height' : 'vs shoulder height'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Stand tall with the dumbbells at your thighs, palms facing them or facing in, elbows soft.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 18, q[1]];
      },
    },
    {
      title: 'Raise',
      text: 'Raise them in front of you to shoulder height and pause. No swinging.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Lower',
      text: 'Lower slowly, for 3 seconds, and stop just before the dumbbells rest on your thighs.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 2, q[1] + 16];
      },
    },
  ],
  mistakes: [
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'You lean back and push your hips forward to throw the dumbbells up.',
      why: 'Momentum lifts the weight, so the front delts barely work, and your lower back takes the strain.',
      fix: 'Go lighter, brace your abs and move only your arms.',
    },
    {
      id: 'high',
      label: 'Too high',
      looks: 'The dumbbells go up past your shoulders toward your face.',
      why: 'Above shoulder height the upper traps take over from the front delts.',
      fix: 'Stop with your arms level with the floor, and pause there.',
    },
  ],
};

/* ---------- Bent-Over Dumbbell Reverse Fly ---------- */

const RF_HIP: V3 = [-30, 82, 0];

function reverseFlyPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const rise = mode === 'rise' ? 34 * Math.min(1, q * 1.2) : 0;
  const t = trunk({ hip: RF_HIP, lean: 74 - rise, nod: -24 + rise * 0.4, protract: mix(4, mode === 'row' ? -4 : -1, q) });
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    // from hanging under the shoulders, out in a wide arc to level with the back
    const out: V3 = [F.f[0] * -0.02, F.f[1] * -0.02, k];
    const d = toward([0, -1, 0.12 * k], out, q);
    const reach = mode === 'row' ? mix(59.5, 33, q) : 59.5;
    return { hand: madd(t.shoulder[s], d, reach), elbow: mode === 'row' ? toward([0, 0.1, k], [-0.35, 1, 0.1 * k], q) : toward([-0.1, 0.1, k], [-0.25, 1, 0], q), palm: toward([0, 0, -k], [0, -1, 0], q) };
  };
  const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const bentOverReverseFly: Demo = {
  id: 'bent-over-reverse-fly',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Lower', conc: 'Raise', top: 'Pause' },
  muscles: [
    { m: 'rearDelt', act: 0.82 },
    { m: 'midBack', act: 0.55 },
  ],
  pose: (p, mode) => reverseFlyPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 12, r: 6.5 });
    if (view === 'front') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'row' && p > 0.5, 8));
      if (p > 0.9 && mode !== 'rise') cv.over.push(label(cv, P.head, mode === 'row' ? 'elbows bent: a row' : 'level with your back', { dy: -22, anchor: 'middle', bad: mode === 'row' }));
    } else if (mode === 'rise' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
  },
  readouts: [
    { label: 'Torso from upright', value: torsoAngle, hint: (v) => (v < 55 ? { text: 'too upright', bad: true } : 'nearly level: good') },
    { ...bendRead, hint: (v) => (v < 120 ? { text: 'turning into a row', bad: true } : 'soft bend') },
  ],
  steps: [
    {
      title: 'Hinge',
      text: 'Hinge until your torso is nearly parallel to the floor, back flat, the dumbbells hanging under your shoulders. Or sit bent over at the end of a bench.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0], q[1] + 16];
      },
    },
    {
      title: 'Raise',
      text: 'Raise the dumbbells out to your sides with soft elbows, pinkies leading, until your arms are level with your back.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Lower',
      text: 'Lower slowly, for 3 seconds, without letting your torso bounce.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.L.e);
        return [q[0] + 12, q[1] + 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'row',
      label: 'Turning it into a row',
      looks: 'Your elbows bend and the dumbbells come up close to your ribs.',
      why: 'Bent elbows shorten the lever, so your lats and mid-back lift the weight instead of your rear delts.',
      fix: 'Go lighter and keep your arms long, reaching out to the sides.',
    },
    {
      id: 'rise',
      label: 'Standing up',
      looks: 'Your chest comes up as the dumbbells rise.',
      why: 'The more upright you are, the more the side delts and traps take over from the rear delts.',
      fix: 'Hold the hinge for the whole set, or rest your forehead or chest on a bench.',
    },
  ],
};
