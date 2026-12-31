import { arms, footAngles, inFrame, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, guide, label, path, track, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { barbell, cableLine, column, dumbbell, handle, post } from '@/lib/formDemo/kit';
import { add, angleAt, madd, mix, mix3, mul, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';

/**
 * The presses on a bench, push day: Flat Barbell Bench Press (push-a2 as the
 * peak set, push-b1), Incline Dumbbell Press (push-a3, push-b2 as the peak
 * set) and Seated Cable Incline Press (push-a1, push-b3).
 */

const Z: V3 = [0, 0, 1];

/** A point along the spine, s cm up from its base (as the drawing's trunk shape uses). */
const spineAt = (t: Trunk, s: number): V3 => (s <= 18 ? madd(t.base, t.lumbar.u, s) : madd(t.waist, t.thorax.u, s - 18));
const midShoulders = (t: Trunk): V3 => mix3(t.shoulder.R, t.shoulder.L, 0.5);

/** On a bench tipped `incline`° up from flat, head toward −x, feet on the floor. */
function onBench(incline: number, hip: V3, extra: { thoracic?: number; protract?: number; lift?: number } = {}) {
  const t = trunk({
    hip: add(hip, [0, extra.lift ?? 0, 0]),
    // hips lifting off the bench (a mistake): the shoulders stay down, so the trunk tips toward the head
    lean: -(90 - incline) - (Math.asin(Math.min(1, (extra.lift ?? 0) / 50)) * 180) / Math.PI,
    thoracic: extra.thoracic ?? 0,
    protract: extra.protract ?? -2.5,
    nod: incline > 0 ? 10 : 4,
  });
  const foot = (s: Side) => leg(t, s, { foot: [hip[0] + 46, 0, sign(s) * 30], ...footAngles(s, 0, 16), knee: [0.4, 1, 0.3 * sign(s)] });
  return { t, legs: { R: foot('R'), L: foot('L') } };
}

/** Elbows out from the sides, seen from above (0 = against the body, 90 = straight out). */
const elbowFlare = (P: Pose) => {
  const ua = sub(P.arms.R.e, P.arms.R.s);
  const down = P.thorax.u; // toward the head on a bench
  const along = -(ua[0] * down[0] + ua[1] * down[1] + ua[2] * down[2]);
  const out = Math.abs(ua[0] * P.thorax.r[0] + ua[1] * P.thorax.r[1] + ua[2] * P.thorax.r[2]);
  return (Math.atan2(out, along) * 180) / Math.PI;
};
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);

const flareRead = {
  label: 'Elbows from your sides',
  value: elbowFlare,
  // (any arm pressed nearly straight points away from the chest: only the mistake is a flare)
  hint: (v: number, mode: string) => (v > 78 ? (mode === 'flare' ? { text: 'flared out', bad: true } : 'arms pressed out') : v < 35 ? 'tucked in' : 'about 45–70°: good'),
};

/* ---------- Flat Barbell Bench Press ---------- */

const BENCH_HIP: V3 = [0, 53, 0];
const GRIP = 40;
const BP_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 0.4],
  ['conc', 1],
  ['top', 0.35],
];

function benchPose(p: number, mode: string, phase: PhaseKind): Pose {
  let lift = 0;
  if (mode === 'butt' && phase !== 'ecc') lift = 9 * Math.sin(Math.PI * Math.min(1, p * 1.25));
  const { t, legs } = onBench(0, BENCH_HIP, { thoracic: -6, lift });
  const S = midShoulders(t);
  const topY = S[1] + Math.sqrt(61.5 * 61.5 - (GRIP - 18) ** 2) - (mode === 'wrists' ? 3.5 : 0);
  const touch = madd(spineAt(t, mode === 'flare' ? 40 : 33), t.thorax.f, 23.5);
  const top: V3 = [S[0], topY, 0];
  const q = smooth(p);
  const bar: V3 = [mix(touch[0], top[0], Math.sqrt(q)), mix(touch[1], top[1], q), 0];
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow: V3 = mode === 'flare' ? [0, -1, k * 1.6] : [0.6, -1, k * 0.85];
    const hand: V3 = [bar[0], bar[1], k * GRIP];
    if (mode === 'wrists') return { hand, elbow, handDir: [-0.62, 0.78, 0] as V3, palm: [0.6, 0.6, 0] as V3 };
    return { hand, elbow, palm: [0.6, 0.6, 0] as V3 };
  };
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

export const benchPress: Demo = {
  id: 'bench-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  tempo: BP_TEMPO,
  words: { ecc: 'Lower', conc: 'Press', pause: 'Touch' },
  muscles: [
    { m: 'chest', act: 0.95 },
    { m: 'frontDelt', act: 0.62 },
    { m: 'triceps', act: 0.58 },
  ],
  pose: benchPose,
  scene({ cv, view, pose: P, mode, p }) {
    const side = view === 'side';
    cv.push(-99, floor(cv, [-10, 0, 0], 95));
    cv.push(-35, path('fd-pad', box(cv, [-22, 41, 0], [1, 0, 0], [0, 1, 0], Z, 118, 8, 28)));
    post(cv, [-70, 0, 0], [-70, 37, 0], 6);
    post(cv, [25, 0, 0], [25, 37, 0], 6);
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (side) {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(benchPose(i / 16, mode, 'conc')));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'butt' && p > 0.05 && p < 0.9) cv.over.push(warn(cv, madd(P.hip, P.pelvis.f, -10), 8));
      if (mode === 'wrists') cv.over.push(warn(cv, A.w, 5.5));
      if (p < 0.25) cv.over.push(label(cv, barOf(P), mode === 'flare' ? 'toward the neck' : 'lower chest', { dx: 8, dy: -6, bad: mode === 'flare' }));
    } else {
      for (const s of SIDES) {
        const A = P.arms[s];
        if (mode === 'flare') cv.over.push(warn(cv, A.e, 6.5));
      }
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 172 ? 'arms straight' : v < 75 ? 'bar on the chest' : '') }, flareRead],
  steps: [
    {
      title: 'Set up',
      text: 'Lie with your eyes under the bar, feet flat, shoulder blades squeezed together and down. Grip a little wider than your shoulders.',
      at: startOf(BP_TEMPO, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 6, q[1] - 16];
      },
    },
    {
      title: 'Lower',
      text: 'Lower the bar for a full 3 seconds to your lower chest, elbows about 45–70° from your sides.',
      at: startOf(BP_TEMPO, 'ecc') + 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
    {
      title: 'Touch',
      text: 'A light touch on your chest, no bounce, then drive.',
      at: startOf(BP_TEMPO, 'pause') + 0.2,
      during: ['pause'],
      mark: ({ cv, right }) => {
        const q = cv.P(barOf(right));
        return [q[0] + 12, q[1] - 14];
      },
    },
    {
      title: 'Press',
      text: 'Drive the bar back up over your shoulders, feet pressing the floor, hips on the bench.',
      at: startOf(BP_TEMPO, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 14, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbows flared',
      looks: 'Elbows straight out to the sides, the bar coming down toward your neck.',
      why: 'It strains the front of your shoulders and moves the work off the middle and lower chest this lift targets.',
      fix: 'Tuck your elbows to about 45–70° from your sides and touch the bar on your lower chest.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping the bar fast and bouncing it off your chest.',
      why: 'Your rib cage does the first part of the lift, and you skip the slow 3-second lowering that builds the most muscle.',
      fix: 'Take 3 seconds down, a light touch, then drive.',
      tempo: [
        ['ecc', 0.8],
        ['pause', 0],
        ['conc', 0.8],
        ['top', 0.2],
      ],
    },
    {
      id: 'butt',
      label: 'Hips lifting',
      looks: 'Your hips come up off the bench as you drive the bar up.',
      why: 'It turns the press into a decline press and arches your lower back under a heavy bar.',
      fix: 'Keep your hips on the bench. Drive with your legs into the floor, not up.',
    },
    {
      id: 'wrists',
      label: 'Wrists bent back',
      looks: 'Your wrists fold back so the bar sits behind your forearms.',
      why: 'The load levers on your wrist joints instead of going straight down your forearms.',
      fix: 'Grip the bar low in your palm, knuckles to the ceiling, wrists stacked over your elbows.',
    },
  ],
};

/* ---------- Incline Dumbbell Press and Seated Cable Incline Press ---------- */

type Incline = 'dumbbells' | 'cables';

function makeIncline(kind: Incline): Demo {
  const incline = kind === 'dumbbells' ? 30 : 35;
  const HIP: V3 = [0, 50, 0];
  // relative to each shoulder, in the trunk's own directions (forward = off the chest, up = toward the head, out)
  const bottom = kind === 'dumbbells' ? { f: 6, u: -3, o: 26 } : { f: 9, u: 0, o: 24 };
  const top = kind === 'dumbbells' ? { f: 58.5, u: 2, o: 3 } : { f: 57.5, u: 8, o: 6 };
  const TEMPO: Tempo =
    kind === 'dumbbells'
      ? [
          ['ecc', 3],
          ['pause', 1],
          ['conc', 1],
          ['top', 0.35],
        ]
      : [
          ['ecc', 3],
          ['pause', 1],
          ['conc', 1],
          ['top', 0.15],
        ];
  function at(p: number, mode: string): Pose {
    let pp = p;
    if (mode === 'half') pp = 0.45 + 0.55 * p;
    const { t, legs } = onBench(incline, HIP);
    const F = t.thorax;
    const spec = (s: Side) => {
      const k = sign(s);
      const q = smooth(pp);
      let f = mix(bottom.f, top.f, q);
      const u = mix(bottom.u, top.u, q) + (mode === 'flare' ? 7 * (1 - q) : 0);
      let o = mix(bottom.o, top.o, q) + 3 * Math.sin(Math.PI * q);
      if (mode === 'clack') o -= 8 * sstep(0.55, 1, q);
      if (mode === 'rest') f = mix(bottom.f, top.f + 2.8, q);
      const hand = inFrame(t.shoulder[s], F, f, u, k * o);
      const elbow =
        mode === 'flare' ? add(mul(F.f, -0.6), mul(F.r, k * 1.6)) : add(add(mul(F.f, -1 + q), mul(F.r, k * 0.9)), mul(F.u, -0.5));
      return { hand, elbow, palm: F.u };
    };
    return pose(t, arms(t, spec('R'), spec('L')), legs);
  }
  const gripOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
  const dumb = kind === 'dumbbells';
  return {
    id: dumb ? 'incline-db-press' : 'cable-incline-press',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'front', label: 'Front', cam: CAMS.front },
    ],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Press' },
    muscles: [
      { m: 'upperChest', act: dumb ? 0.86 : 0.82 },
      { m: 'frontDelt', act: dumb ? 0.7 : 0.74 },
      { m: 'triceps', act: 0.5 },
    ],
    pose: at,
    scene({ cv, view, pose: P, mode, p }) {
      const side = view === 'side';
      cv.push(-99, floor(cv, [0, 0, 0], side ? 90 : 75));
      const pel = trunk({ hip: HIP, lean: -(90 - incline) }).pelvis;
      cv.push(-35, path('fd-pad', box(cv, madd(madd(HIP, pel.u, 34), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 74, 28)));
      cv.push(-34, path('fd-pad', box(cv, [8, 40, 0], [1, 0, 0], [0, 1, 0], Z, 34, 6.5, 30)));
      post(cv, [4, 0, 0], [4, 37, 0], 6);
      post(cv, [-30, 0, 0], madd(madd(HIP, pel.u, 30), pel.f, -16), 5);
      if (dumb) for (const s of SIDES) dumbbell(cv, P.arms[s].h, P.thorax.r, { half: 15, r: 8.5 });
      else {
        for (const s of SIDES) {
          const k = sign(s);
          const pulley = column(cv, -26, k * 60, 22, [0, 0, -k * 4]);
          const h = P.arms[s].h;
          cableLine(cv, pulley, madd(h, Z, k * 5));
          handle(cv, h, P.thorax.r, 6);
        }
      }
      if (side) {
        const pts: V3[] = [];
        for (let i = 0; i <= 16; i++) pts.push(gripOf(at(i / 16, mode)));
        cv.over.push(track(cv, pts));
        const A = P.arms.R;
        const bend = elbowBend(P);
        cv.over.push(angleArc(cv, A.s, A.e, A.h, bend, mode === 'rest' && bend > 175, 8));
        if (mode === 'half' && p < 0.3) cv.over.push(label(cv, gripOf(P), 'stopped short', { dx: 9, dy: 4, bad: true }));
        if (mode === 'rest' && p > 0.85) cv.over.push(warn(cv, A.e, 6));
      } else {
        if (mode === 'flare') for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
        if (mode === 'clack' && p > 0.7) cv.over.push(warn(cv, gripOf(P), 9));
        for (const s of SIDES) {
          const A = P.arms[s];
          cv.over.push(guide(cv, A.e, madd(A.e, P.thorax.f, 30), false));
        }
      }
    },
    readouts: [
      {
        label: 'Elbow bend',
        value: elbowBend,
        hint: (v, mode) => (v > 175 && mode === 'rest' ? { text: 'locked and resting', bad: true } : v < 70 ? 'deep stretch' : ''),
      },
      flareRead,
    ],
    steps: [
      {
        title: 'Set up',
        text: dumb
          ? 'Bench at about 30°, feet flat, shoulder blades back and down. Dumbbells at the sides of your chest, palms facing forward.'
          : 'Bench at about 35° between the low pulleys. Set the seat so the handles start at upper-chest height.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 8, q[1] - 16];
        },
      },
      {
        title: 'Lower',
        text: dumb
          ? 'Lower for 3 seconds and let the dumbbells sink until you feel a deep stretch across your upper chest. Hold for 1 second.'
          : 'Let the handles come back for 3 seconds to upper-chest height. Hold the stretch for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] + 9, q[1] + 9];
        },
      },
      {
        title: 'Press',
        text: dumb
          ? 'Press up and slightly in, stopping before the dumbbells touch.'
          : 'Drive up and slightly back along the incline. Don’t rest at the top: go straight into the next rep.',
        at: startOf(TEMPO, 'top') + 0.05,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] - 14, q[1] - 6];
        },
      },
    ],
    mistakes: [
      dumb
        ? {
            id: 'clack',
            label: 'Clacking',
            looks: 'Bringing the dumbbells together so they bump at the top.',
            why: 'Your chest gets to rest at the top, and the dumbbells swing in instead of pressing up.',
            fix: 'Press up and slightly in, and stop with the dumbbells a few centimetres apart.',
          }
        : {
            id: 'rest',
            label: 'Resting at the top',
            looks: 'Locking your elbows at the top and pausing there.',
            why: 'The cables keep your upper chest working even at the top. Resting there throws away the tension this exercise is good for.',
            fix: 'Stop just short of locking and go straight back down into the next rep.',
            tempo: [
              ['ecc', 3],
              ['pause', 1],
              ['conc', 1],
              ['top', 1.4],
            ],
          },
      {
        id: 'half',
        label: 'Half reps',
        looks: dumb ? 'The dumbbells stop well above your chest.' : 'The handles never come back to chest height.',
        why: 'You skip the deep stretch, which is where this exercise builds the upper chest best.',
        fix: dumb ? 'Let the dumbbells sink until you feel the stretch, then hold for 1 second.' : 'Let the handles come all the way back to upper-chest height, then hold for 1 second.',
      },
      {
        id: 'flare',
        label: 'Elbows flared',
        looks: 'Elbows straight out to the sides, the weights coming down toward your neck.',
        why: 'It strains the front of your shoulders and takes work off your upper chest.',
        fix: 'Keep your elbows about 45–70° from your sides, with the weights coming down to your upper chest.',
      },
    ],
  };
}

export const inclineDbPress = makeIncline('dumbbells');
export const cableInclinePress = makeIncline('cables');

