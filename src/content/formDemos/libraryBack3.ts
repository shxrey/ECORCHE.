import { arms, footAngles, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell, handle, post } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mix3, mul, norm, rot, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, legDirs, toward } from './limbs';

/**
 * Library demos (Phase 2, batch 3, drafts until checked): the Pendlay Row,
 * Chest-Supported Dumbbell Row, Reverse Pec Deck and Machine Lateral Raise.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const torsoAngle = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;

/* ---------- Pendlay Row ---------- */

const PR_HIP: V3 = [-36, 77, 0];
const PR_GRIP = 27;
const PLATE_R = 22.5;
const PENDLAY: Tempo = [
  ['ecc', 1],
  ['pause', 1],
  ['conc', 0.6],
  ['top', 0.3],
];

function pendlayTrunk(p: number, mode: string): Trunk {
  const q = smooth(p);
  const rise = mode === 'rise' ? 28 * q : 0;
  return trunk({ hip: PR_HIP, lean: 80 - rise, lumbar: mode === 'round' ? 20 * (1 - q) : 0, nod: -30 + rise * 0.5, protract: mix(4, -4, q) });
}

function pendlayPose(p: number, mode: string): Pose {
  const t = pendlayTrunk(p, mode);
  const q = smooth(p);
  const F = t.thorax;
  // from the floor under the shoulders to the lower chest
  const floorBar: V3 = [mix3(t.shoulder.R, t.shoulder.L, 0.5)[0] - 3, PLATE_R, 0];
  const chest = madd(madd(t.waist, F.u, 12), F.f, 13);
  const bar = mix3(floorBar, chest, q);
  const spec = (s: Side) => ({ hand: [bar[0], bar[1], sign(s) * PR_GRIP] as V3, elbow: [-1, 0.6, 0.5 * sign(s)] as V3, palm: [-1, 0, 0] as V3 });
  const feet = (s: Side) => leg(t, s, { foot: [12, 0, sign(s) * 15], ...footAngles(s, 0, 10), knee: [1, 0, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: feet('R'), L: feet('L') });
}

const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

export const pendlayRow: Demo = {
  id: 'pendlay-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: PENDLAY,
  words: { ecc: 'Lower', conc: 'Row', pause: 'Reset' },
  muscles: [
    { m: 'midBack', act: 0.88 },
    { m: 'lats', act: 0.75 },
    { m: 'rearDelt', act: 0.6 },
    { m: 'lowerBack', act: 0.5 },
  ],
  pose: (p, mode) => pendlayPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 90));
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, PLATE_R, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(pendlayPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (mode === 'rise' && p > 0.5) cv.over.push(warn(cv, P.neck, 7));
      if (mode === 'round' && p < 0.3) cv.over.push(warn(cv, P.waist, 8));
      if (p < 0.05) cv.over.push(label(cv, barOf(P), 'on the floor: reset', { dx: 26, dy: -4 }));
      if (p > 0.95) cv.over.push(label(cv, barOf(P), 'lower chest', { dx: 12, dy: 12 }));
    }
  },
  readouts: [{ label: 'Torso from upright', value: torsoAngle, hint: (v) => (v > 72 ? 'about parallel: good' : v < 55 ? { text: 'too upright', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Bar on the floor under your mid-foot. Hinge until your torso is about parallel to the floor, back flat, and grip it.',
      at: startOf(PENDLAY, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0], q[1] - 14];
      },
    },
    {
      title: 'Row',
      text: 'Row it hard to your lower chest, your torso staying still.',
      at: startOf(PENDLAY, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 4, q[1] - 12];
      },
    },
    {
      title: 'Set it down',
      text: 'Lower it back to the floor and let it settle. Reset your brace before every rep.',
      at: 0.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] + 14, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'rise',
      label: 'Standing up',
      looks: 'Your chest comes up as you row, so the bar travels to your stomach.',
      why: 'The hips and lower back lift the bar instead of your upper back.',
      fix: 'Keep your torso parallel to the floor for the whole rep; go lighter if it rises.',
    },
    {
      id: 'round',
      label: 'Back rounding',
      looks: 'Your lower back rounds as you reach down to the bar.',
      why: 'Pulling from the floor with a round back loads your spine.',
      fix: 'Brace and set a flat back before every rep, bending your knees a little more if you need to.',
    },
  ],
};

/* ---------- Chest-Supported Dumbbell Row ---------- */

const CS_HIP: V3 = [-14, 74, 0];
const CS_LEAN = 52;

function csTrunk(p: number, mode: string): Trunk {
  const lift = mode === 'chest' ? 18 * smooth(p) : 0;
  return trunk({ hip: CS_HIP, lean: CS_LEAN - lift, nod: -14, protract: mix(5, -4, smooth(p)) });
}

function csRowPose(p: number, mode: string): Pose {
  const t = csTrunk(p, mode);
  const q = smooth(mode === 'short' ? 0.35 + 0.65 * p : p);
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    // from hanging straight down beside the bench to the elbow drawn back past the torso, forearm vertical
    const ua = toward([0, -1, 0.12 * k], add(add(mul(F.u, -0.8), mul(F.f, -0.5)), mul(F.r, 0.25 * k)), q);
    const fa = toward([0, -1, 0.1 * k], [0.05, -1, 0.04 * k], q);
    return armDirs(t, s, ua, fa, { palm: [0, 0, -k] });
  };
  const legOf = (s: Side) => leg(t, s, { foot: [-52, 0, sign(s) * 14], ...footAngles(s, 30, 4), knee: [1, 0, 0.05 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const chestSupportedDumbbellRow: Demo = {
  id: 'chest-supported-dumbbell-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  words: { ecc: 'Lower', conc: 'Row', top: 'Squeeze' },
  muscles: [
    { m: 'midBack', act: 0.86 },
    { m: 'lats', act: 0.72 },
    { m: 'rearDelt', act: 0.58 },
    { m: 'biceps', act: 0.4 },
  ],
  pose: (p, mode) => csRowPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    // the bench, at the torso's own angle, under the chest
    const b = csTrunk(0, 'right').thorax;
    const pad = madd(madd(CS_HIP, b.u, 22), b.f, 15);
    cv.push(-30, path('fd-pad', box(cv, pad, b.f, b.u, Z, 6.5, 78, 30)));
    const under = madd(madd(pad, b.f, 4), b.u, -8);
    post(cv, [under[0], 0, 0], under, 6, 'fd-eq2', -40);
    cv.push(-41, path('fd-eq2', box(cv, [under[0], 2, 0], [1, 0, 0], [0, 1, 0], Z, 60, 4, 30)));
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, rot(norm(sub(P.arms[s].h, P.arms[s].e)), Z, 90), { half: 14, r: 7.5 });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'chest' && p > 0.6) cv.over.push(warn(cv, P.shoulder.R, 7));
      if (p < 0.1) cv.over.push(label(cv, A.h, mode === 'short' ? 'arms still bent' : 'arms hanging straight', { dx: -14, dy: 4, anchor: 'end', bad: mode === 'short' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arms straight' : v < 85 ? 'beside the ribs' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie face down on a 30–45° bench, chest on the pad, a dumbbell in each hand hanging straight down.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 8];
      },
    },
    {
      title: 'Row',
      text: 'Row them up beside your ribs and squeeze your shoulder blades together, chest staying on the pad.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 4, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until your arms hang straight.',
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
      id: 'chest',
      label: 'Chest off the pad',
      looks: 'Your chest lifts off the bench as you row.',
      why: 'Your lower back starts helping, which the bench is there to stop.',
      fix: 'Keep your chest on the pad; use lighter dumbbells if it lifts.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The dumbbells never hang all the way down.',
      why: 'The upper back gets its stretch at the bottom, which a short rep skips.',
      fix: 'Let your arms hang straight between reps.',
    },
  ],
};

/* ---------- Reverse Pec Deck ---------- */

const RP_HIP: V3 = [0, 51, 0];

function reversePecPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.6 * p : p);
  const t = trunk({ hip: RP_HIP, lean: 8, nod: -2, protract: mode === 'squeeze' ? mix(2, -6, q) : 1 });
  const F = t.thorax;
  // the arms sweep back from in front of the chest to in line with the body, elbows softly bent
  const a = mix(78, -4, q);
  const rad = (x: number) => x * DEG;
  const spec = (s: Side) => {
    const k = sign(s);
    const ua = add(add(mul(F.r, k * Math.cos(rad(a))), mul(F.f, Math.sin(rad(a)))), mul(F.u, -0.08));
    const fa = add(add(mul(F.r, k * Math.cos(rad(a + 18))), mul(F.f, Math.sin(rad(a + 18)))), mul(F.u, -0.04));
    return armDirs(t, s, ua, fa, { palm: mul(F.r, -k) });
  };
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, [1, 0, 0.12 * sign(s)], [0.05, -1, 0]));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const reversePecDeck: Demo = {
  id: 'reverse-pec-deck',
  views: [
    { id: 'top', label: 'From above', cam: CAMS.top },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  words: { ecc: 'Return', conc: 'Sweep back' },
  muscles: [
    { m: 'rearDelt', act: 0.9 },
    { m: 'midBack', act: 0.55 },
    { m: 'sideDelt', act: 0.35 },
  ],
  pose: (p, mode) => reversePecPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 75));
    cv.push(-40, path('fd-pad', box(cv, [-4, RP_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 36)));
    // the chest pad in front, on the machine's column
    cv.push(-38, path('fd-pad', box(cv, [24, RP_HIP[1] + 34, 0], [0, 1, 0], [1, 0, 0], Z, 48, 6.5, 30)));
    post(cv, [32, 0, 0], [32, 150, 0], 8, 'fd-eq2', -80);
    post(cv, [-4, 0, 0], [-4, RP_HIP[1] - 12, 0], 6);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      // each handle hangs from a lever that turns about a pivot right above the shoulder
      const sh = P.shoulder[s];
      const y = sh[1] + 26;
      const over: V3 = [h[0], y, h[2]];
      post(cv, [sh[0], y + 4, sh[2]], [sh[0], y - 2, sh[2]], 6, 'fd-eq2', cv.depth(sh) - 4);
      post(cv, [sh[0], y, sh[2]], over, 3, 'fd-eq2', cv.depth(h) - 3);
      post(cv, over, madd(h, [0, 1, 0], 5), 2.6, 'fd-eq2', cv.depth(h) - 3);
      handle(cv, h, [0, 1, 0], 8);
    }
    if (view === 'top') {
      if (p > 0.9) cv.over.push(label(cv, P.arms.R.h, mode === 'short' ? 'stopped short' : 'in line with the body', { dy: 30, anchor: 'end', bad: mode === 'short' }));
    } else if (mode === 'squeeze' && p > 0.6) cv.over.push(warn(cv, P.shoulder.R, 7));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 150 ? 'soft bend: good' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Face the pad with the handles at shoulder height, arms out in front, elbows softly bent.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 14, q[1]];
      },
    },
    {
      title: 'Sweep back',
      text: 'Sweep your arms back in a wide arc until they’re in line with your body, without squeezing your shoulder blades together.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 8, q[1] - 8];
      },
    },
    {
      title: 'Return',
      text: 'Return slowly, for 3 seconds, until your rear delts stretch.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] + 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'squeeze',
      label: 'Squeezing the blades',
      looks: 'Your shoulder blades pinch together as your arms come back.',
      why: 'The mid-back takes the end of the rep away from the rear delts.',
      fix: 'Keep your shoulder blades still against your ribs; only your arms move.',
    },
    {
      id: 'short',
      label: 'Stopping short',
      looks: 'Your arms stop well in front of your body.',
      why: 'The rear delts work hardest as the arms come in line with the body.',
      fix: 'Go lighter and sweep back until your arms are level with your body.',
    },
  ],
};

/* ---------- Machine Lateral Raise ---------- */

const ML_HIP: V3 = [0, 55, 0];

function machineLateralPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const shrug = mode === 'shrug' ? q : 0;
  const t = trunk({ hip: ML_HIP, lean: 2, nod: -2, elev: 5 * shrug });
  const top = mode === 'high' ? 0.7 : 0;
  const spec = (s: Side) => {
    const k = sign(s);
    // the upper arm from down at the side to level, the forearm forward to the handle
    const ua = toward([0.06, -1, 0.28 * k], [0.06, top, k], q);
    const fa = toward([1, 0.2, 0.1 * k], [1, 0.1, 0], q);
    return armDirs(t, s, ua, fa, { palm: [0, 0, -k] });
  };
  const legOf = (s: Side) => leg(t, s, { foot: [44, 0, sign(s) * 18], knee: [1, 0.2, 0.12 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

const armLift = (P: Pose) => {
  const ua = norm(sub(P.arms.R.e, P.arms.R.s));
  return Math.acos(Math.max(-1, Math.min(1, -ua[1]))) / DEG;
};

export const machineLateralRaise: Demo = {
  id: 'machine-lateral-raise',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  words: { ecc: 'Lower', conc: 'Raise', top: 'Pause' },
  muscles: [
    { m: 'sideDelt', act: 0.92 },
    { m: 'frontDelt', act: 0.35 },
    { m: 'upperTraps', act: 0.3 },
  ],
  pose: (p, mode) => machineLateralPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 75));
    cv.push(-40, path('fd-pad', box(cv, [4, ML_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 30)));
    cv.push(-41, path('fd-pad', box(cv, [-14, ML_HIP[1] + 26, 0], [0, 1, 0], [-1, 0, 0], Z, 52, 6.5, 30)));
    post(cv, [-4, 0, 0], [-4, ML_HIP[1] - 12, 0], 6);
    for (const s of SIDES) {
      const A = P.arms[s];
      const k = sign(s);
      // the pad on the outside of the upper arm, just above the elbow, on a lever from the shoulder's pivot
      const ua = norm(sub(A.e, A.s));
      // the arm's outside: out to the side when it hangs, up when it's level
      const n = norm([0, k * ua[2], -k * ua[1]]);
      const pad = madd(madd(A.e, ua, -7), n, 6);
      cv.push(cv.depth(pad) + 1, path('fd-pad', box(cv, pad, ua, n, [1, 0, 0], 14, 6, 10)));
      const pivot: V3 = [A.s[0] - 12, A.s[1], k * 22];
      post(cv, [pivot[0], 0, pivot[2]], pivot, 5, 'fd-eq2', -60);
      post(cv, pivot, pad, 3.5, 'fd-eq2', cv.depth(pad) - 2);
      handle(cv, A.h, [0, 1, 0], 6);
    }
    if (view === 'front') {
      if (mode === 'shrug' && p > 0.6) for (const s of SIDES) cv.over.push(warn(cv, P.shoulder[s], 6.5));
      if (p > 0.9) cv.over.push(label(cv, P.neck, mode === 'high' ? 'above the shoulders' : 'elbows at shoulder height', { dy: -36, anchor: 'middle', bad: mode === 'high' }));
    }
  },
  readouts: [{ label: 'Upper arm from your side', value: armLift, hint: (v, mode) => (mode === 'high' && v > 105 ? { text: 'too high', bad: true } : v > 80 ? 'shoulder height' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Line your shoulders up with the machine’s pivot and set the pads just above your elbows.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.shoulder.R);
        return [q[0] + 12, q[1] - 10];
      },
    },
    {
      title: 'Raise',
      text: 'Raise your elbows out to shoulder height and pause.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] + 10];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until the pads almost touch your sides.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'shrug',
      label: 'Shrugging',
      looks: 'Your shoulders hike up toward your ears as your arms rise.',
      why: 'The upper traps take over from the side delts.',
      fix: 'Keep your shoulders down and lead with your elbows.',
    },
    {
      id: 'high',
      label: 'Too high',
      looks: 'Your elbows go well above your shoulders.',
      why: 'Above shoulder height the traps take the work and the shoulder joint gets pinched.',
      fix: 'Stop with your elbows at shoulder height.',
    },
  ],
};
