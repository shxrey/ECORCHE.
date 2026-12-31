import { arm, arms, footAngles, leg, pose, sign, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { box, CAMS, capsule, floor, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, post, rod } from '@/lib/formDemo/kit';
import { add, DEG, madd, mix, mix3, mul, norm, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { onLever, rearm, releg } from './redraw';

/**
 * The rows, pull day: Seated Cable Lat Rows (pull-a2), Seated Cable Flexion
 * Rows (pull-a3, pull-b2: shoulder blades reaching forward at the stretch,
 * squeezed back at the finish), Seated Close-Grip Cable Rows (pull-b3, a
 * V-bar) and the Unilateral Plate-Loaded Sagittal Row (pull-a4, one arm,
 * chest on the pad).
 */

const Z: V3 = [0, 0, 1];
const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];
const SEAT = 40;
const HIP: V3 = [0, SEAT + 8, 0];
const PULLEY: V3 = [72, 22, 0];

type Kind = 'lat' | 'flexion' | 'close';

/** "4 cm behind", "4 cm in front", and "Level" in between. */
const fromBack = (v: number) => {
  const cm = Math.round(v);
  return cm > 0 ? `${cm} cm behind` : cm < 0 ? `${-cm} cm in front` : 'Level';
};
const behindTorso = (P: Pose) => {
  // how far the elbow is behind the back of the trunk (cm, + behind)
  const e = P.arms.R.e;
  const back = madd(P.waist, P.thorax.f, -3);
  return -((e[0] - back[0]) * P.thorax.f[0] + (e[1] - back[1]) * P.thorax.f[1] + (e[2] - back[2]) * P.thorax.f[2]);
};

function makeRow(kind: Kind): Demo {
  const half = kind === 'flexion' ? 31 : kind === 'lat' ? 20 : 6;
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    void phase;
    const q = smooth(p);
    let lean = mix(10, -2, q);
    let thoracic = kind === 'flexion' ? mix(12, -4, q) : 0;
    let protract = kind === 'flexion' ? mix(6, -5, q) : mix(4, -4, q);
    let elev = 0;
    let finish = 1;
    if (mode === 'swing') lean = mix(32, -20, q);
    if (mode === 'shrug') elev = 4.5 * sstep(0.4, 1, q);
    if (mode === 'arms') {
      protract = 0;
      thoracic = 0;
      finish = 0.62;
    }
    const t = trunk({ hip: HIP, lean, thoracic, protract, elev, nod: -lean * 0.4 });
    const S = mix3(t.shoulder.R, t.shoulder.L, 0.5);
    const out: V3 = madd(madd(S, t.thorax.f, 55), t.thorax.u, -9);
    const target =
      kind === 'flexion' ? madd(madd(t.neck, t.thorax.f, 24), t.thorax.u, -16) : kind === 'lat' ? madd(madd(t.waist, t.thorax.f, 26), t.thorax.u, 4) : madd(madd(t.waist, t.thorax.f, 24), t.thorax.u, 0);
    const hc = mix3(out, target, q * finish);
    const spec = (s: Side) => {
      const k = sign(s);
      const elbow: V3 = kind === 'flexion' ? [-0.7, -0.15, k * 1.1] : kind === 'lat' ? [-1, -0.35, k * 0.35] : [-1, -0.45, k * 0.15];
      return { hand: [hc[0], hc[1], k * half] as V3, elbow, palm: kind === 'close' ? ([0, 0, -k] as V3) : ([0, -1, 0] as V3), crease: [0, 1, 0] as V3 };
    };
    const foot = (s: Side) => leg(t, s, { foot: [64, 16, sign(s) * 13], dir: norm([0.25, 1, 0]), up: norm([-1, 0.25, 0]), knee: [0.4, 1, 0] });
    return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
  }
  const handleOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
  return {
    id: kind === 'lat' ? 'seated-cable-row' : kind === 'flexion' ? 'flexion-row' : 'close-grip-row',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'top', label: 'From above', cam: CAMS.top },
    ],
    tempo: TEMPO,
    words: { ecc: 'Reach', conc: 'Row', top: 'Squeeze' },
    muscles: [
      { m: 'midBack', act: kind === 'flexion' ? 0.9 : kind === 'lat' ? 0.88 : 0.85 },
      { m: 'lats', act: kind === 'flexion' ? 0.48 : kind === 'lat' ? 0.6 : 0.65 },
      { m: 'rearDelt', act: kind === 'flexion' ? 0.5 : 0.3 },
      { m: 'biceps', act: kind === 'flexion' ? 0.3 : 0.45 },
    ],
    pose: at,
    // the heels rest on the floor, not through it
    drawn(p, mode, phase) {
      const P = at(p, mode, phase);
      const up = (Q: Pose, s: Side) => releg(Q, s, { ankle: add(P.legs[s].ankle, [0, 2.7, 0]), dir: P.legs[s].dir, up: P.legs[s].up });
      return up(up(P, 'R'), 'L');
    },
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [20, 0, 0], 90));
      cv.push(-12, path('fd-pad', wbox(cv, [0, SEAT - 3, 0], 40, 6.5, 32)));
      post(cv, [-40, 4, 0], [95, 4, 0], 7, 'fd-eq2', -70);
      post(cv, [0, 4, 0], [0, SEAT - 6, 0], 6, 'fd-eq2', -60);
      cv.push(-20, path('fd-eq', box(cv, [70, 20, 0], norm([1, -0.25, 0]), norm([0.25, 1, 0]), Z, 5, 36, 44)));
      const h = handleOf(P);
      cableLine(cv, PULLEY, h, cv.depth(h) - 3);
      if (kind === 'close') {
        rod(cv, madd(h, Z, -8), madd(h, Z, 8), 1.5);
        rod(cv, h, madd(h, [1, 0, 0], 8), 1.3);
      } else rod(cv, madd(h, Z, -half - 8), madd(h, Z, half + 8), 1.6);
      if (view === 'side') {
        if (mode === 'swing') cv.over.push(warn(cv, P.waist, 8));
        if (mode === 'arms' && p > 0.7) cv.over.push(label(cv, P.arms.R.e, 'elbows stop short', { dx: -8, dy: 10, anchor: 'end', bad: true }));
        if (p > 0.85 && mode === 'right') cv.over.push(label(cv, P.arms.R.e, 'squeeze', { dx: -8, dy: 10, anchor: 'end' }));
      } else if (mode === 'shrug' && p > 0.6) for (const s of ['R', 'L'] as Side[]) cv.over.push(warn(cv, P.shoulder[s], 6));
    },
    readouts: [
      {
        label: 'Elbows',
        value: behindTorso,
        show: fromBack,
        hint: (v) => (v > 3 ? 'past the torso' : 'vs your back'),
      },
      {
        label: 'Torso',
        value: (P) => Math.asin(Math.max(-1, Math.min(1, P.thorax.u[0]))) / DEG,
        show: (v) => (Math.abs(v) < 4 ? 'Upright' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'forward' : 'back'}`),
        // (the flexion row's upper back rounds forward at the stretch, on purpose)
        hint: (v) => (v > (kind === 'flexion' ? 26 : 20) || v < -15 ? { text: 'rocking', bad: true } : kind === 'flexion' && v > 12 ? 'reaching forward' : 'chest tall'),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text:
          kind === 'close'
            ? 'Sit tall with your feet on the platform and knees soft, holding a close, neutral V-bar.'
            : kind === 'flexion'
              ? 'Sit tall with your feet on the platform and knees soft, holding a wide bar.'
              : 'Sit tall with your feet on the platform and knees soft, the cable running low and straight to the handle.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 16, q[1]];
        },
      },
      {
        title: 'Row',
        text:
          kind === 'flexion'
            ? 'Pull into a hard squeeze of your shoulder blades. Think about flexing your mid-back, not just bending your arms.'
            : kind === 'close'
              ? 'Pull to your stomach, elbows tight to your sides and well past your torso.'
              : 'Drive your elbows back past your torso and squeeze your shoulder blades together, chest tall.',
        at: startOf(TEMPO, 'top') + 0.2,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 4, q[1] - 14];
        },
      },
      {
        title: 'Reach',
        text:
          kind === 'flexion'
            ? 'Let the handle pull your arms and shoulder blades forward for 3 seconds until they fully spread. Hold for 1 second.'
            : 'Let the handle pull your arms forward for 3 seconds until your shoulder blades spread. Hold for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(handleOf(P));
          return [q[0] + 4, q[1] - 14];
        },
      },
    ],
    mistakes: [
      {
        id: 'swing',
        label: 'Rocking',
        looks: 'Leaning far forward to reach and throwing yourself back to pull.',
        why: 'Your lower back and momentum move the weight instead of your mid-back.',
        fix: 'Keep your chest tall and your torso nearly still. Go lighter if you need to rock.',
      },
      {
        id: 'arms',
        label: 'Arms only',
        looks: 'Bending your elbows while your shoulder blades stay put.',
        why: 'Your biceps do the work, and your mid-back, the muscle this row is for, hardly moves.',
        fix: 'Let your shoulder blades reach forward, then pull them back together before your arms finish.',
      },
      {
        id: 'shrug',
        label: 'Shrugging',
        looks: 'Your shoulders rise toward your ears as you pull.',
        why: 'Your upper traps take over from your mid-back.',
        fix: 'Pull your shoulder blades back and down, away from your ears.',
      },
    ],
  };
}

export const seatedCableRow = makeRow('lat');
export const flexionRow = makeRow('flexion');
export const closeGripRow = makeRow('close');

/* ---------- Unilateral Plate-Loaded Sagittal Row ---------- */

const SR_HIP: V3 = [0, 52, 0];

function sagittalPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const turn = mode === 'twist' ? -16 * sstep(0.4, 1, q) : 0;
  const t = trunk({ hip: SR_HIP, lean: 34, turn, protract: { R: mix(5, -4, q), L: 3 }, nod: -12 });
  const F = t.thorax;
  const S = t.shoulder.R;
  const reachOut = madd(madd(S, F.f, 54), F.u, -18);
  const pulled = madd(madd(madd(t.waist, F.f, 8), F.u, 8), F.r, 6);
  const end = mode === 'short' ? mix3(reachOut, pulled, 0.6) : pulled;
  const hand = mix3(reachOut, end, q);
  const out = mode === 'flare' ? 1.6 : 0.25;
  const R = arm(t, 'R', { hand, elbow: add(mul(F.f, -1), mul(F.r, out)), palm: mul(F.r, -1), crease: F.f });
  const L = arm(t, 'L', { hand: madd(madd(t.shoulder.L, F.f, 52), F.u, -16), elbow: [0, -1, -0.5], palm: F.r });
  const foot = (s: Side) => leg(t, s, { foot: [40, 0, sign(s) * 18], ...footAngles(s, 0, 10), knee: [1, 0.3, 0] });
  return pose(t, { R, L }, { R: foot('R'), L: foot('L') });
}

/** The machine as drawn: each handle hangs from its own lever, turning about an axle up in front; the fist passes beside the ribs. */
const SR_HUB: V3 = [98, 132, 0];
const SR_LONG = 93.1;
const SR_REST: V3 = [65, 45, -19];
function drawnSagittal(p: number, mode: string): Pose {
  const P = onLever(sagittalPose(p, mode), SR_HUB, () => SR_LONG, (h) => mix(25, 19, sstep(22, 62, h[0])), ['R']);
  // the other hand stays on its handle, which doesn't move
  return rearm(P, 'L', { hand: SR_REST, elbow: [0, -1, -0.5], palm: P.thorax.r });
}

export const sagittalRow: Demo = {
  id: 'sagittal-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.top },
  ],
  tempo: TEMPO,
  words: { ecc: 'Reach', conc: 'Row', top: 'Squeeze' },
  muscles: [
    { m: 'midBack', act: 0.92, side: 'R' },
    { m: 'lats', act: 0.65, side: 'R' },
    { m: 'biceps', act: 0.48, side: 'R' },
    { m: 'rearDelt', act: 0.4, side: 'R' },
  ],
  pose: sagittalPose,
  drawn: drawnSagittal,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 85));
    cv.push(-12, path('fd-pad', wbox(cv, [0, 45, 0], 36, 6.5, 32)));
    post(cv, [0, 2, 0], [0, 42, 0], 6, 'fd-eq2', -60);
    // the chest pad
    const padC = madd(madd(SR_HIP, [Math.sin(34 * DEG), Math.cos(34 * DEG), 0], 36), [Math.cos(34 * DEG), -Math.sin(34 * DEG), 0], 17);
    cv.push(cv.depth(padC) - 10, path('fd-pad', box(cv, padC, [Math.cos(34 * DEG), -Math.sin(34 * DEG), 0], [Math.sin(34 * DEG), Math.cos(34 * DEG), 0], Z, 7, 36, 30)));
    post(cv, [44, 2, 0], madd(padC, [1, 0, 0], 4), 6, 'fd-eq2', -60);
    // the handles on their levers
    post(cv, [SR_HUB[0], 0, 0], SR_HUB, 7, 'fd-eq2', -60);
    rod(cv, [SR_HUB[0], SR_HUB[1], -34], [SR_HUB[0], SR_HUB[1], 34], 2.6, -59);
    for (const s of ['R', 'L'] as Side[]) {
      const h = P.arms[s].h;
      cv.push(cv.depth(h) - 0.5, path('fd-metal', capsule(cv, madd(h, [0, 1, 0], -6), 1.7, madd(h, [0, 1, 0], 6), 1.7)));
      cv.push(cv.depth(h) - 1, path('fd-eq', capsule(cv, madd(h, [0, 1, 0], 6), 2.3, [SR_HUB[0], SR_HUB[1], sign(s) * 32], 2.3)));
    }
    if (view === 'side') {
      if (mode === 'twist' && p > 0.5) cv.over.push(warn(cv, P.shoulder.R, 7));
      if (mode === 'short' && p > 0.7) cv.over.push(label(cv, P.arms.R.e, 'elbow stops short', { dx: 6, dy: -8, bad: true }));
    } else if (mode === 'flare' && p > 0.4) cv.over.push(warn(cv, P.arms.R.e, 6.5));
  },
  readouts: [
    {
      label: 'Elbow',
      value: behindTorso,
      show: fromBack,
      hint: (v) => (v > 3 ? 'past the torso' : 'vs your back'),
    },
    {
      label: 'Elbow out',
      value: (P) => {
        const ua = sub(P.arms.R.e, P.arms.R.s);
        const d = norm(ua);
        return Math.asin(Math.max(-1, Math.min(1, d[0] * P.thorax.r[0] + d[1] * P.thorax.r[1] + d[2] * P.thorax.r[2]))) / DEG;
      },
      hint: (v) => (v > 35 ? { text: 'flaring out', bad: true } : 'close to your side'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Brace your chest against the pad, feet planted. Take the handle with your working arm stretched forward.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 4, q[1] - 16];
      },
    },
    {
      title: 'Row',
      text: 'Pull straight back, not out to the side, driving your elbow as far behind your torso as it goes. Chest stays on the pad.',
      at: startOf(TEMPO, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 6, q[1] - 13];
      },
    },
    {
      title: 'Reach',
      text: 'Let the handle carry your arm and shoulder blade forward for 3 seconds. Hold the stretch for 1 second. Finish one arm, then the other.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbow flaring',
      looks: 'Your elbow swings out to the side as you pull.',
      why: 'It turns the row into a rear-delt pull and takes work off your mid-back and lats.',
      fix: 'Pull straight back, the elbow brushing past your side.',
    },
    {
      id: 'twist',
      label: 'Twisting off the pad',
      looks: 'Your chest peels off the pad and your torso turns to finish the rep.',
      why: 'Your torso’s rotation moves the handle instead of your back muscles.',
      fix: 'Keep your chest pressed into the pad. Stop where your elbow stops.',
    },
    {
      id: 'short',
      label: 'Short reps',
      looks: 'Your elbow stops at your side instead of going behind your torso.',
      why: 'The last part, with the elbow behind you, is where your mid-back works hardest.',
      fix: 'Keep pulling until your elbow is well behind your torso, then squeeze.',
    },
  ],
};
