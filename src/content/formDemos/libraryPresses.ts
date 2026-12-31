import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell, handle, post } from '@/lib/formDemo/kit';
import { add, angleAt, cross, madd, mix, mix3, mul, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { archedOnPad } from './redraw';

/**
 * Library demos (Phase 2, batch 2): the Flat Dumbbell
 * Bench Press, Close-Grip Bench Press, Seated Machine Chest Press, Standing
 * Barbell Overhead Press and the Arnold Press.
 */

const Z: V3 = [0, 0, 1];
const T = PROGRAM_TEMPO;
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const bendRead = { label: 'Elbow bend', value: elbowBend };
const midShoulders = (t: Trunk): V3 => mix3(t.shoulder.R, t.shoulder.L, 0.5);
const between = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
const PRESS_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 0.35],
];

/* ---------- On a flat bench: dumbbells, and the close-grip bar ---------- */

const FLAT_HIP: V3 = [0, 53, 0];

function flat(): Trunk {
  return trunk({ hip: FLAT_HIP, lean: -90, thoracic: -6, protract: -2.5, nod: 4 });
}

function flatLegs(t: Trunk) {
  const foot = (s: Side) => leg(t, s, { foot: [FLAT_HIP[0] + 46, 0, sign(s) * 30], ...footAngles(s, 0, 16), knee: [0.4, 1, 0.3 * sign(s)] });
  return { R: foot('R'), L: foot('L') };
}

/** A point on the chest: `up` cm from the waist toward the head, on the front of the ribs. */
const onChest = (t: Trunk, up: number): V3 => madd(madd(t.waist, t.thorax.u, up), t.thorax.f, 22);

function benchScene(cv: Parameters<Demo['scene']>[0]['cv']) {
  cv.push(-99, floor(cv, [0, 0, 0], 90));
  cv.push(-35, path('fd-pad', box(cv, [-18, 42, 0], [1, 0, 0], [0, 1, 0], Z, 112, 6.5, 28)));
  for (const x of [-60, 26]) post(cv, [x, 0, 0], [x, 39, 0], 6);
}

function dbBenchPose(p: number, mode: string): Pose {
  const t = flat();
  const S = midShoulders(t);
  const q = smooth(mode === 'half' ? 0.5 + 0.5 * p : p);
  const touch = onChest(t, mode === 'flare' ? 27 : 20);
  const spec = (s: Side) => {
    const k = sign(s);
    // the dumbbells come down to the sides of the chest, wider than the shoulders, and meet a little in at the top
    const hand: V3 = [mix(touch[0], S[0], Math.sqrt(q)), mix(touch[1] + 2, S[1] + 57, q), k * mix(mode === 'flare' ? 46 : 38, 15, q)];
    const elbow: V3 = mode === 'flare' ? [0, -1, k * 1.8] : [0.55, -1, k * 1];
    return { hand, elbow, palm: [0.6, 0.8, 0] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), flatLegs(t));
}

export const dumbbellBenchPress: Demo = {
  id: 'dumbbell-bench-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: PRESS_TEMPO,
  words: { ecc: 'Lower', conc: 'Press', pause: 'Stretch' },
  muscles: [
    { m: 'chest', act: 0.9 },
    { m: 'frontDelt', act: 0.6 },
    { m: 'triceps', act: 0.5 },
  ],
  pose: (p, mode) => dbBenchPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    benchScene(cv);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 15, r: 8 });
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
      if (p < 0.15) cv.over.push(label(cv, A.h, mode === 'flare' ? 'toward the neck' : 'beside the mid-chest', { dx: 10, dy: -8, bad: mode === 'flare' }));
    } else if (mode === 'flare' && p < 0.3) {
      for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 165 ? 'arms straight' : v < 85 ? 'deep stretch' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Kick the dumbbells up from your knees as you lie back, feet flat, and set your shoulder blades back and down.',
      at: startOf(PRESS_TEMPO, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 8, q[1] - 16];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to the sides of your mid-chest, forearms vertical, until your chest stretches.',
      at: startOf(PRESS_TEMPO, 'ecc') + 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
    {
      title: 'Press',
      text: 'Press up and slightly in until your arms are straight over your shoulders, without knocking the dumbbells together.',
      at: startOf(PRESS_TEMPO, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 14, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The dumbbells stop well above your chest.',
      why: 'Dumbbells let you go deeper than a bar; stopping short gives that stretch away.',
      fix: 'Lower until your chest stretches, then press.',
    },
    {
      id: 'flare',
      label: 'Elbows flared',
      looks: 'Your elbows straight out to the sides and the dumbbells drifting toward your neck.',
      why: 'It puts the front of your shoulders in a weak, strained spot at the bottom.',
      fix: 'Keep your elbows a little in from straight out and lower beside your mid-chest.',
    },
  ],
};

const CG_GRIP = 25;

function closeGripPose(p: number, mode: string): Pose {
  const t = flat();
  const S = midShoulders(t);
  const q = smooth(p);
  const touch = onChest(t, mode === 'flare' ? 26 : 14);
  const bar: V3 = [mix(touch[0], S[0], Math.sqrt(q)), mix(touch[1] + 1.5, S[1] + 59, q), 0];
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = mode === 'flare' ? [0, -1, k * 1.7] : [1, -1, k * 0.4];
    return { hand: [bar[0], bar[1], k * CG_GRIP] as V3, elbow, palm: [0.6, 0.8, 0] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), flatLegs(t));
}

export const closeGripBenchPress: Demo = {
  id: 'close-grip-bench-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: PRESS_TEMPO,
  words: { ecc: 'Lower', conc: 'Press', pause: 'Touch' },
  muscles: [
    { m: 'triceps', act: 0.85 },
    { m: 'chest', act: 0.7 },
    { m: 'frontDelt', act: 0.55 },
  ],
  pose: (p, mode) => closeGripPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    benchScene(cv);
    for (const k of [-1, 1]) post(cv, [-38, 0, k * 52], [-38, 118, k * 52], 6, 'fd-eq2', -70);
    barbell(cv, between(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(between(closeGripPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (p < 0.15) cv.over.push(label(cv, between(P), mode === 'flare' ? 'too high' : 'lower chest', { dx: 9, dy: -6, bad: mode === 'flare' }));
    } else {
      if (p < 0.2) cv.over.push(label(cv, between(P), 'about shoulder width', { dy: -14, anchor: 'middle' }));
      if (mode === 'flare' && p < 0.3) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 170 ? 'locked out' : v < 75 ? 'bar on the chest' : '') }],
  steps: [
    {
      title: 'Grip',
      text: 'Lie with your eyes under the bar and grip it about shoulder width apart. Narrower than that strains the wrists.',
      at: startOf(PRESS_TEMPO, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(between(P));
        return [q[0] - 12, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to your lower chest, elbows tucked close to your sides.',
      at: startOf(PRESS_TEMPO, 'ecc') + 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
    {
      title: 'Press',
      text: 'Press back up and finish with your elbows locked.',
      at: startOf(PRESS_TEMPO, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 12, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbows flared',
      looks: 'Your elbows swing out and the bar comes down high on your chest.',
      why: 'It turns the lift back into a normal bench press, and the triceps do less.',
      fix: 'Keep your elbows close to your sides and touch the bar lower on your chest.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping the bar fast and bouncing it off your chest.',
      why: 'The bounce lifts the bottom of the rep for you.',
      fix: 'Take 3 seconds down, touch lightly, then press.',
      tempo: [
        ['ecc', 0.8],
        ['pause', 0],
        ['conc', 0.8],
        ['top', 0.2],
      ],
    },
  ],
};

/* ---------- Seated Machine Chest Press ---------- */

const MC_HIP: V3 = [0, 52, 0];

function machinePressPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.45 + 0.55 * p : p);
  const reach = mode === 'reach' ? 6 * q : 0;
  const t = trunk({ hip: MC_HIP, lean: -6 + reach * 0.6, nod: -2, protract: mix(-3, -1, q) + reach });
  const spec = (s: Side) => {
    const k = sign(s);
    const sh = t.shoulder[s];
    const hand: V3 = [sh[0] + mix(28, 56, q), sh[1] - 6, k * mix(36, 22, q)];
    return { hand, elbow: [-1, -0.5, k * 0.9] as V3, palm: [1, 0, 0] as V3 };
  };
  const legOf = (s: Side) => leg(t, s, { foot: [48, 0, sign(s) * 16], knee: [1, 0.2, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const machineChestPress: Demo = {
  id: 'machine-chest-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.top },
  ],
  words: { ecc: 'Return', conc: 'Press' },
  muscles: [
    { m: 'chest', act: 0.88 },
    { m: 'frontDelt', act: 0.55 },
    { m: 'triceps', act: 0.5 },
  ],
  pose: (p, mode) => machinePressPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 80));
    cv.push(-40, path('fd-pad', box(cv, [6, MC_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 36)));
    cv.push(-41, path('fd-pad', box(cv, [-14, MC_HIP[1] + 32, 0], [0, 1, 0], [-1, 0, 0], Z, 62, 6.5, 32)));
    post(cv, [-22, 0, 0], [-22, 150, 0], 8, 'fd-eq2', -80);
    post(cv, [6, 0, 0], [6, MC_HIP[1] - 12, 0], 6);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      // each handle on a lever arm swinging from a pivot low in front of the seat
      const pivot: V3 = [52, 22, sign(s) * 38];
      post(cv, pivot, madd(h, [0, 1, 0], -7), 3.2, 'fd-eq2', cv.depth(h) + 3);
      handle(cv, h, [0, 1, 0], 7);
    }
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'short' && p < 0.15) cv.over.push(label(cv, A.h, 'no stretch', { dx: 8, dy: -8, bad: true }));
      if (mode === 'reach' && p > 0.8) cv.over.push(warn(cv, P.shoulder.R, 7));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 160 ? 'almost straight' : v < 80 ? 'chest stretched' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Set the seat so the handles line up with your mid-chest. Sit with your back and shoulder blades against the pad.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 10];
      },
    },
    {
      title: 'Press',
      text: 'Press until your arms are almost straight, keeping your shoulder blades on the pad.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 8, q[1] - 10];
      },
    },
    {
      title: 'Return',
      text: 'Let the handles come back for 3 seconds until your chest stretches, without the stack touching down.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 8, q[1] + 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The handles never come back past your chest.',
      why: 'The machine is safe to take deep; stopping short skips the part of the rep that builds the chest best.',
      fix: 'Let the handles come back until your chest stretches, then press.',
    },
    {
      id: 'reach',
      label: 'Shoulders reaching',
      looks: 'Your shoulders roll off the pad as your arms straighten.',
      why: 'The front delts take over the end of the press.',
      fix: 'Keep your shoulder blades back on the pad and stop just short of locking out.',
    },
  ],
};

/* ---------- Standing Barbell Overhead Press ---------- */

const OHP_GRIP = 26;

function ohpPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'half' ? 0.5 * p : p);
  const arch = mode === 'arch' ? Math.sin(Math.PI * Math.min(1, q * 1.2)) : 0;
  // the head moves back while the bar passes the face, then through under it
  const nod = mix(-2, 12, Math.sin(Math.PI * Math.min(1, q * 1.6)));
  const t = trunk({ hip: [-2 + 4 * arch, STAND_HIP - 0.3, 0], lean: -2 - 10 * arch, lumbar: -14 * arch, nod: -nod, elev: mix(0, 3, q) });
  const S = midShoulders(t);
  const forward = mode === 'forward' ? 14 * q : 0;
  // from the front of the shoulders, out around the chin, to over the middle of the foot
  const bar: V3 = [mix(S[0] + 10, 4 + forward, q) + 4 * Math.sin(Math.PI * q), mix(S[1] + 3, S[1] + 58 - 0.5 * forward, q), 0];
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow = add(mul([0.7, -1, 0.25 * k] as V3, 1 - q), mul([0.1, 0, k] as V3, q));
    return { hand: [bar[0], bar[1], k * OHP_GRIP] as V3, elbow, palm: [0.4, 1, 0] as V3 };
  };
  const feet = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 16], ...footAngles(s, 0, 10), knee: [1, 0, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: feet('R'), L: feet('L') });
}

export const barbellOverheadPress: Demo = {
  id: 'barbell-overhead-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'frontDelt', act: 0.9 },
    { m: 'sideDelt', act: 0.6 },
    { m: 'triceps', act: 0.6 },
    { m: 'upperTraps', act: 0.4 },
  ],
  pose: (p, mode) => ohpPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [4, 0, 0], 80));
    barbell(cv, between(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(between(ohpPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (p > 0.9) cv.over.push(label(cv, between(P), mode === 'forward' ? 'in front of the feet' : 'over mid-foot', { dx: 10, dy: -6, bad: mode === 'forward' }));
      if (mode === 'arch' && p > 0.3 && p < 0.9) cv.over.push(warn(cv, P.waist, 8));
    } else {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p > 0.4, 8));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 165 ? 'locked out' : v < 70 ? 'bar at the collarbones' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Bar on the front of your shoulders, hands just outside them, feet under your hips. Squeeze your glutes and brace your abs.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(between(P));
        return [q[0] + 12, q[1] + 6];
      },
    },
    {
      title: 'Press',
      text: 'Press straight up, moving your head back out of the way, then through once the bar passes it. Finish with the bar over your mid-foot.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(between(P));
        return [q[0] + 12, q[1] - 4];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds back to your collarbones, head moving back again as the bar passes your face.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 14, q[1] + 2];
      },
    },
  ],
  mistakes: [
    {
      id: 'arch',
      label: 'Leaning back',
      looks: 'Your hips push forward and your lower back arches to get the bar up.',
      why: 'It turns the press into an incline press and loads your lower back.',
      fix: 'Squeeze your glutes and brace your abs so your ribs stay down, and go lighter.',
    },
    {
      id: 'forward',
      label: 'Bar out front',
      looks: 'The bar finishes in front of your face instead of over your feet.',
      why: 'The bar is harder to hold out front, and your shoulders and back strain to keep it there.',
      fix: 'Push your head through as the bar passes it, so the bar ends over your mid-foot.',
    },
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The bar stops at about head height.',
      why: 'You skip the top half, where the triceps and upper traps finish the press.',
      fix: 'Press all the way to locked arms over your head.',
    },
  ],
};

/* ---------- Arnold Press ---------- */

const AP_HIP: V3 = [0, 55, 0];

function arnoldPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'half' ? 0.6 * p : p);
  const arch = mode === 'arch' ? q : 0;
  const t = trunk({ hip: AP_HIP, lean: -6 - 10 * arch, lumbar: -12 * arch, nod: -2 + 6 * arch });
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    const sh = t.shoulder[s];
    // three keys: in front of the shoulders palms in, out to the sides turning, overhead palms forward
    const a: V3 = add(sh, add(add(mul(F.f, 12), mul(F.u, 9)), mul(F.r, -k * 4)));
    const b: V3 = add(sh, add(add(mul(F.f, 4), mul(F.u, 26)), mul(F.r, k * 12)));
    const c: V3 = add(sh, add(add(mul(F.f, 1), mul(F.u, 58)), mul(F.r, -k * 5)));
    const hand = q < 0.45 ? mix3(a, b, q / 0.45) : mix3(b, c, (q - 0.45) / 0.55);
    const elbow = q < 0.45 ? add(mul([0.6, -1, 0.1 * k] as V3, 1 - q / 0.45), mul([0, -1, k * 1.2] as V3, q / 0.45)) : ([0, -0.4, k] as V3);
    const turn = Math.PI * Math.min(1, q / 0.8);
    return { hand, elbow, palm: [-Math.cos(turn), 0, -k * Math.sin(turn)] as V3 };
  };
  const legOf = (s: Side) => leg(t, s, { foot: [44, 0, sign(s) * 20], knee: [1, 0.2, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const arnoldPress: Demo = {
  id: 'arnold-press',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'frontDelt', act: 0.88 },
    { m: 'sideDelt', act: 0.62 },
    { m: 'triceps', act: 0.55 },
  ],
  pose: (p, mode) => arnoldPose(p, mode),
  // leaning back, the shoulders stay on the pad and the lower back arches off it
  drawn(p, mode) {
    const P = arnoldPose(p, mode);
    return mode === 'arch' ? archedOnPad(P, 6, 6 + 15.4 * smooth(p)) : P;
  },
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 75));
    cv.push(-40, path('fd-pad', box(cv, [4, AP_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 30)));
    cv.push(-41, path('fd-pad', box(cv, [-14, AP_HIP[1] + 30, 0], [0, 1, 0], [-1, 0, 0], Z, 60, 6.5, 28)));
    post(cv, [-4, 0, 0], [-4, AP_HIP[1] - 12, 0], 6);
    for (const s of SIDES) {
      const A = P.arms[s];
      // the handle runs across the palm: square to the forearm and to the way the palm faces
      dumbbell(cv, A.h, cross(sub(A.h, A.e), A.palm), { half: 14, r: 7.5 });
    }
    if (view === 'front') {
      if (p < 0.12) cv.over.push(label(cv, P.arms.R.h, 'palms facing you', { dx: 12, dy: 4 }));
      if (p > 0.9 && mode !== 'half') cv.over.push(label(cv, P.arms.R.h, 'palms forward', { dx: 12, dy: -2 }));
      if (mode === 'half' && p > 0.85) cv.over.push(label(cv, P.arms.R.h, 'stopped short', { dx: 12, dy: -2, bad: true }));
    } else {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'arch' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 160 ? 'arms overhead' : v < 50 ? 'start: palms in' : '') }],
  steps: [
    {
      title: 'Start',
      text: 'Sit tall with the dumbbells in front of your shoulders, palms facing you, elbows in front of you.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 12, q[1] + 4];
      },
    },
    {
      title: 'Press and turn',
      text: 'As you press, open your arms out to the sides and turn your palms forward, finishing overhead with them facing away.',
      at: startOf(T, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Reverse the turn for 3 seconds on the way down, back to palms facing you.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 12, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'Stopping short',
      looks: 'The dumbbells stop at head height, arms still bent.',
      why: 'You skip the top, where the shoulders and triceps finish the press.',
      fix: 'Press until your arms are straight overhead.',
    },
    {
      id: 'arch',
      label: 'Leaning back',
      looks: 'You lean back and arch your lower back as the dumbbells go up.',
      why: 'It turns the press into an incline press and loads your lower back.',
      fix: 'Keep your back against the pad, ribs down, and go lighter.',
    },
  ],
};
