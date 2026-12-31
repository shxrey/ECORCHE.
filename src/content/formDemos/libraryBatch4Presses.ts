import { arms, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, capsule, floor, guide, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo } from '@/lib/formDemo/demo';
import { barbell, post } from '@/lib/formDemo/kit';
import { madd, mix, smooth, type V3 } from '@/lib/formDemo/math';
import { barOf, benchLegs, drop, elbowBend, flatBench, inclineBench, lying, midShoulders, onChest, smith, TOUCH, UP, uprightBench, Z } from './libraryBatch4Kit';
import { dirAt, legDirs } from './limbs';
import { onRails } from './redraw';

/**
 * Library demos (Phase 2, batch 4): the Smith Machine
 * Bench Press, Smith Machine Incline Press, Decline Barbell Bench Press,
 * Seated Barbell Shoulder Press and Smith Machine Shoulder Press.
 */

const T = PROGRAM_TEMPO;

/* ---------- Smith Machine Bench Press and Smith Machine Incline Press ---------- */

const GRIP = 38;

type Bench = 'flat' | 'incline';

const SMITH: Record<Bench, { incline: number; hip: V3; thoracic: number; touch: number; high: number }> = {
  // where the bar comes down, cm up the ribs from the waist: right, and too high
  flat: { incline: 0, hip: [0, 53, 0], thoracic: -6, touch: 16, high: 29 },
  incline: { incline: 30, hip: [0, 50, 0], thoracic: 0, touch: 23, high: 33 },
};

function smithPressPose(kind: Bench, p: number, mode: string): Pose {
  const c = SMITH[kind];
  const t = lying(c.incline, c.hip, { thoracic: c.thoracic });
  const S = midShoulders(t);
  const high = mode === 'high';
  const touch = onChest(t, high ? c.high : c.touch, 22.5);
  // the rails: the bar only goes straight up and down
  const x = touch[0];
  const top = S[1] + drop(61.2, x - S[0], GRIP - 18);
  const y = mix(mode === 'half' ? mix(touch[1], top, 0.45) : touch[1], top, smooth(p));
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = high ? [-0.1, -1, k * 1.9] : [0.45, -1, k * 0.95];
    return { hand: [x, y, k * GRIP] as V3, elbow, palm: [0.6, 0.7, 0] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), benchLegs(t, c.hip));
}

function makeSmithPress(kind: Bench): Demo {
  const flat = kind === 'flat';
  const c = SMITH[kind];
  const at = (p: number, mode: string) => smithPressPose(kind, p, mode);
  const drawn = (p: number, mode: string) => onRails(at(p, mode), at(p, 'right'));
  const chestY = barOf(at(0, 'right'))[1];
  return {
    id: flat ? 'smith-machine-bench-press' : 'smith-incline-press',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'front', label: 'Front', cam: CAMS.front },
    ],
    tempo: TOUCH,
    words: { ecc: 'Lower', conc: 'Press', pause: 'Touch' },
    muscles: flat
      ? [
          { m: 'chest', act: 0.82 },
          { m: 'frontDelt', act: 0.5 },
          { m: 'triceps', act: 0.48 },
        ]
      : [
          { m: 'upperChest', act: 0.8 },
          { m: 'frontDelt', act: 0.62 },
          { m: 'triceps', act: 0.45 },
        ],
    pose: at,
    drawn,
    scene({ cv, view, pose: P, mode, p }) {
      // the bench goes where the lifter lies; the rails stay put
      const x = P.hip[0] - c.hip[0];
      if (flat) flatBench(cv, x);
      else inclineBench(cv, c.incline, P.hip, x);
      const bar = barOf(P);
      smith(cv, bar, { stops: chestY - 9, top: 178 });
      if (view === 'side') {
        cv.over.push(track(cv, [barOf(drawn(0, mode)), barOf(drawn(1, mode))]));
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
        const where = mode === 'half' ? 'stopped short' : mode === 'high' ? 'toward the neck' : flat ? 'mid-chest' : 'upper chest';
        if (p < 0.2) cv.over.push(label(cv, bar, where, { dx: 22, dy: mode === 'half' ? 4 : -8, bad: mode !== 'right' }));
      } else {
        for (const s of SIDES) {
          const A = P.arms[s];
          if (mode === 'high' && p < 0.4) cv.over.push(warn(cv, A.e, 6.5));
          // forearms upright under the bar
          if (mode === 'right' && p < 0.3) cv.over.push(guide(cv, A.e, madd(A.e, UP, 34)));
        }
      }
    },
    readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 160 ? 'arms straight' : v < 85 ? 'bar on the chest' : mode === 'half' && v < 125 ? { text: 'no stretch', bad: true } : '') }],
    steps: [
      {
        title: 'Set the bench',
        text: flat
          ? 'Move the bench until the bar touches your mid-chest with your forearms vertical. Set the safety stops just below that point.'
          : 'Set a 30° bench under the bar so it lands just below your collarbones, and set the safety stops.',
        at: startOf(TOUCH, 'top') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 8, q[1] - 16];
        },
      },
      {
        title: 'Lower',
        text: flat
          ? 'Turn the bar off its hooks and lower it for 3 seconds, deep, to your mid-chest.'
          : 'Turn the bar off its hooks and lower it for 3 seconds to a light touch on your upper chest, elbows a little in from flared.',
        at: startOf(TOUCH, 'ecc') + 1.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] + 10, q[1] + 8];
        },
      },
      {
        title: 'Press',
        text: flat ? 'Press hard up the rails to straight arms, your shoulder blades staying on the bench.' : 'Press straight up the rails until your arms are straight.',
        at: startOf(TOUCH, 'conc') + 0.45,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(barOf(P));
          return [q[0] + 14, q[1] - 6];
        },
      },
    ],
    mistakes: [
      {
        id: 'high',
        label: flat ? 'Bench too far down' : 'Bar at the neck',
        looks: 'The bar comes down toward your neck and your elbows point straight out to the sides.',
        why: 'The rails can’t bend around you: a badly placed bench puts the front of your shoulders in a strained spot on every rep.',
        fix: flat ? 'Slide the bench until the bar meets your mid-chest with your forearms vertical.' : 'Slide the bench until the bar lands just below your collarbones, elbows a little in.',
      },
      {
        id: 'half',
        label: 'Half reps',
        looks: 'The bar stops well above your chest.',
        why: 'The stretch at the bottom is the part a balanced bar lets you train hardest; stopping short gives it away.',
        fix: 'Lower the bar all the way to your chest, taking weight off if you need to.',
      },
    ],
  };
}

export const smithMachineBenchPress = makeSmithPress('flat');
export const smithInclinePress = makeSmithPress('incline');

/* ---------- Decline Barbell Bench Press ---------- */

const DC_HIP: V3 = [0, 66, 0];
const DECLINE = -20;
const DC_GRIP = 39;

function declinePose(p: number, mode: string): Pose {
  const t = lying(DECLINE, DC_HIP, { thoracic: -4 });
  const S = midShoulders(t);
  const q = smooth(p);
  const touch = onChest(t, mode === 'high' ? 27 : 9, 22.5);
  const top: V3 = [S[0], S[1] + drop(61.2, 0, DC_GRIP - 18), 0];
  const bar: V3 = [mix(touch[0], top[0], Math.sqrt(q)), mix(touch[1], top[1], q), 0];
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = mode === 'high' ? [-0.3, -1, k * 1.8] : [0.7, -1, k * 0.8];
    return { hand: [bar[0], bar[1], k * DC_GRIP] as V3, elbow, palm: [0.6, 0.7, 0] as V3 };
  };
  // the knees over the top of the bench, the shins hooked under the pads
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, dirAt(16, 0.06 * sign(s)), dirAt(-68)));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const declineBarbellPress: Demo = {
  id: 'decline-barbell-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  tempo: TOUCH,
  words: { ecc: 'Lower', conc: 'Press', pause: 'Touch' },
  muscles: [
    { m: 'lowerChest', act: 0.88 },
    { m: 'triceps', act: 0.55 },
    { m: 'frontDelt', act: 0.35 },
  ],
  pose: (p, mode) => declinePose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-10, 0, 0], 95));
    const b = lying(DECLINE, DC_HIP).pelvis;
    cv.push(-35, path('fd-pad', box(cv, madd(madd(DC_HIP, b.u, 28), b.f, -12.5), b.f, b.u, Z, 6.5, 108, 28)));
    post(cv, [-58, 0, 0], madd(madd(DC_HIP, b.u, 58), b.f, -16), 6);
    post(cv, [24, 0, 0], madd(madd(DC_HIP, b.u, -20), b.f, -16), 6);
    // the pads: one behind the knees, one over the ankles
    const L = P.legs.R;
    const knee: V3 = [L.knee[0] - 1, L.knee[1] - 10, 0];
    const shin: V3 = [L.ankle[0] + 7.5, L.ankle[1] + 7, 0];
    for (const c of [knee, shin]) cv.push(cv.depth(c) + (view === 'side' ? -20 : 1), path('fd-pad', capsule(cv, madd(c, Z, -20), 4.5, madd(c, Z, 20), 4.5)));
    post(cv, [26, 34, 0], knee, 4, 'fd-eq2', -60);
    post(cv, knee, shin, 3.5, 'fd-eq2', -60);
    for (const k of [-1, 1]) post(cv, [-66, 0, k * 54], [-66, 112, k * 54], 6, 'fd-eq2', -80);
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(declinePose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (p < 0.2) cv.over.push(label(cv, barOf(P), mode === 'high' ? 'toward the neck' : 'lower chest', { dx: 12, dy: -25, bad: mode === 'high' }));
    } else if (mode === 'high' && p < 0.4) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'arms straight' : v < 80 ? 'bar on the chest' : '') }],
  steps: [
    {
      title: 'Lock in',
      text: 'Hook your feet under the pads on a 15–30° decline and pin your shoulder blades. Unrack with a spotter or with the safety arms set.',
      at: startOf(TOUCH, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Lower',
      text: 'Lower the bar under control, for 3 seconds, to your lower chest.',
      at: startOf(TOUCH, 'ecc') + 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
    {
      title: 'Press',
      text: 'Press back up until the bar is over your shoulders, shoulder blades still pinned.',
      at: startOf(TOUCH, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 14, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'high',
      label: 'Bar too high',
      looks: 'The bar comes down on your upper chest, near your neck, with your elbows wide.',
      why: 'It takes the work off the lower chest and strains your shoulders, and on a decline a missed rep rolls toward your neck.',
      fix: 'Touch the bar on your lower chest, elbows a little in from flared.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping the bar fast and bouncing it off your ribs.',
      why: 'The bounce lifts the hardest part of the rep for you, and it’s hard on your ribs.',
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

/* ---------- Seated Barbell Shoulder Press and Smith Machine Shoulder Press ---------- */

const SP_HIP: V3 = [0, 55, 0];
const SP_LEAN = 8;
const SP_GRIP = 29;

type Press = 'barbell' | 'smith';

/** Sitting back on the pad; `arch` (0–1): the hips slide forward and the lower back leaves it, the shoulders still on it. */
function seatedTrunk(arch: number): Trunk {
  const at = (x: number, a: number) => trunk({ hip: madd(SP_HIP, [1, 0, 0], x), lean: -SP_LEAN + 12 * a, lumbar: -20 * a, thoracic: -8 * a, nod: -2 + 6 * a });
  return at(midShoulders(at(0, 0))[0] - midShoulders(at(0, arch))[0], arch);
}

function shoulderPressPose(kind: Press, p: number, mode: string): Pose {
  const free = kind === 'barbell';
  const q = smooth(p);
  const t = seatedTrunk(mode === 'arch' ? 0.35 + 0.65 * q : 0);
  const S = midShoulders(seatedTrunk(0));
  const chin = S[1] + 9;
  const low = mode === 'half' ? chin + 21 : chin;
  // the bar clears the face: free, it drifts back over the shoulders; on the rails it goes straight up
  const front = S[0] + (mode === 'far' ? 33 : 19);
  const end = free ? S[0] + 4 : front;
  const x = free ? mix(front, end, smooth((p - 0.35) / 0.65)) : front;
  const reach = midShoulders(t);
  const top = reach[1] + drop(free ? 61.6 : 60.6, end - reach[0], SP_GRIP - 18);
  const y = mix(low, top, q);
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = [mix(0.5, 0.25, q), mix(-1, -0.2, q), k * mix(0.55, 1, q)];
    return { hand: [x, y, k * SP_GRIP] as V3, elbow, palm: [0.7, 0.7, 0] as V3 };
  };
  const legOf = (s: Side) => leg(t, s, { foot: [46, 0, sign(s) * 20], knee: [1, 0.2, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

function makeShoulderPress(kind: Press): Demo {
  const free = kind === 'barbell';
  const at = (p: number, mode: string) => shoulderPressPose(kind, p, mode);
  const drawn = (p: number, mode: string) => (free ? at(p, mode) : onRails(at(p, mode), at(p, 'right')));
  const chinY = barOf(at(0, 'right'))[1];
  return {
    id: free ? 'seated-barbell-press' : 'smith-shoulder-press',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'front', label: 'Front', cam: CAMS.front },
    ],
    words: { ecc: 'Lower', conc: 'Press' },
    muscles: free
      ? [
          { m: 'frontDelt', act: 0.86 },
          { m: 'triceps', act: 0.58 },
          { m: 'sideDelt', act: 0.55 },
        ]
      : [
          { m: 'frontDelt', act: 0.82 },
          { m: 'triceps', act: 0.55 },
          { m: 'sideDelt', act: 0.5 },
        ],
    pose: at,
    drawn,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [8, 0, 0], 80));
      // on the rails, it's the bench that is in the wrong place
      const x = mode === 'far' ? P.hip[0] - SP_HIP[0] : 0;
      uprightBench(cv, madd(SP_HIP, [1, 0, 0], x), SP_LEAN, x);
      const bar = barOf(P);
      if (free) {
        for (const k of [-1, 1]) post(cv, [-30, 0, k * 56], [-30, 168, k * 56], 6, 'fd-eq2', -80);
        barbell(cv, bar, Z, { half: 100, sleeve: 72, plates: [[77, 20, 4.6]] });
      } else smith(cv, bar, { stops: chinY - 8, top: 214 });
      if (view === 'side') {
        const pts: V3[] = [];
        for (let i = 0; i <= 16; i++) pts.push(barOf(drawn(i / 16, mode)));
        cv.over.push(track(cv, pts));
        if (p < 0.12) cv.over.push(label(cv, bar, mode === 'half' ? 'too high' : mode === 'far' ? 'too far' : 'at the chin', { dx: 22, dy: 3, bad: mode === 'half' || mode === 'far' }));
        if (mode === 'arch' && p > 0.3) cv.over.push(warn(cv, madd(P.waist, P.lumbar.u, -6), 8));
      } else {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
      }
    },
    readouts: [
      {
        label: 'Elbow bend',
        value: elbowBend,
        hint: (v, mode) => (v > (free ? 160 : 150) ? (free ? 'locked out' : 'almost straight') : mode === 'half' && v < 100 ? { text: 'too high to stretch', bad: true } : v < 75 ? 'bar at the chin' : ''),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: free
          ? 'Sit in a rack with the bench upright and unrack the bar at chin height. Back on the pad, ribs down, feet flat.'
          : 'Set an upright bench so the bar comes down just in front of your face. Back on the pad, feet flat.',
        at: startOf(T, 'pause') + 0.5,
        during: ['pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.waist);
          return [q[0] + 26, q[1] - 2];
        },
      },
      {
        title: 'Press',
        text: free ? 'Press straight up, close past your face, until your arms are locked over your shoulders.' : 'Press up the rails until your arms are almost straight.',
        at: startOf(T, 'top') + 0.2,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(barOf(P));
          return [q[0] + 18, q[1] - 16];
        },
      },
      {
        title: 'Lower',
        text: free ? 'Lower under control for 3 seconds to just under your chin.' : 'Lower under control for 3 seconds until the bar is at chin height.',
        at: 1.5,
        during: ['ecc'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] + 12, q[1] + 6];
        },
      },
    ],
    mistakes: [
      free
        ? {
            id: 'arch',
            label: 'Arching off the pad',
            looks: 'Your lower back leaves the pad and your ribs flare as you press.',
            why: 'It turns the press into a steep incline press and loads your lower back.',
            fix: 'Keep your back on the pad and your ribs down, and take weight off if you can’t.',
          }
        : {
            id: 'far',
            label: 'Bench too far back',
            looks: 'The bar tracks well in front of your face, and your arms reach forward to push it.',
            why: 'The rails can’t come to you: with the bar out front, your shoulders fight the leverage instead of the weight.',
            fix: 'Slide the bench forward until the bar passes just in front of your face.',
          },
      {
        id: 'half',
        label: 'Half reps',
        looks: 'The bar turns around at the top of your head.',
        why: 'You skip the bottom half, where the front delts are stretched and do the most work.',
        fix: free ? 'Lower the bar to just under your chin on every rep.' : 'Lower the bar to chin height on every rep.',
      },
    ],
  };
}

export const seatedBarbellPress = makeShoulderPress('barbell');
export const smithShoulderPress = makeShoulderPress('smith');
