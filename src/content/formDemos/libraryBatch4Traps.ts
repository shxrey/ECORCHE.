import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { CAMS, floor, guide, label, track, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { barbell, post, rod } from '@/lib/formDemo/kit';
import { madd, mix, smooth, sstep, type V3 } from '@/lib/formDemo/math';
import { barOf, drop, midShoulders, smith, SQUEEZE, torsoAngle, UP, Z } from './libraryBatch4Kit';
import { onRails } from './redraw';

/**
 * Library demos (Phase 2, batch 4): the Trap Bar Shrug,
 * Smith Machine Shrug and Rack Pull.
 */

/* ---------- Trap Bar Shrug and Smith Machine Shrug ---------- */

type Kind = 'trap' | 'smith';

function shrugPose(kind: Kind, p: number, mode: string, phase: PhaseKind): Pose {
  const trap = kind === 'trap';
  const q = smooth(p);
  const elev = mode === 'short' ? mix(2, 5, q) : mode === 'arms' ? mix(-2.5, 4, q) : mix(-2.5, 7, q);
  const protract = mode === 'roll' ? (phase === 'conc' ? 5 : phase === 'ecc' ? -5 : 0) * Math.sin(Math.PI * q) : 0;
  const bend = mode === 'arms' ? 40 * sstep(0.3, 1, q) : 0;
  const far = mode === 'far';
  const t = trunk({ hip: [far ? -7 : 0, STAND_HIP - 1, 0], lean: far ? 13 : 2, elev, protract, nod: far ? -8 : 2 });
  // the Smith bar's rails: it stays at one distance from the lifter
  const railX = midShoulders(trunk({ hip: [0, STAND_HIP - 1, 0], lean: 2 }))[0] + 10;
  const spec = (s: Side) => {
    const k = sign(s);
    const S = t.shoulder[s];
    const z = k * (trap ? 27 : 25);
    const x = trap ? S[0] : far ? railX + 13 : railX;
    const y = S[1] - drop(61.5 - bend * 0.35, x - S[0], z - S[2]);
    return { hand: [x, y, z] as V3, elbow: [-1, 0.2 * (bend / 40), k * 0.3] as V3, palm: trap ? ([0, 0, -k] as V3) : ([-1, 0, 0] as V3) };
  };
  const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 13], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

function makeShrug(kind: Kind): Demo {
  const trap = kind === 'trap';
  const at = (p: number, mode: string, phase: PhaseKind) => shrugPose(kind, p, mode, phase);
  const lowY = barOf(at(0, 'right', 'pause'))[1];
  return {
    id: trap ? 'trap-bar-shrug' : 'smith-shrug',
    views: [
      { id: 'front', label: 'Front', cam: CAMS.front },
      { id: 'side', label: 'Side', cam: CAMS.side },
    ],
    tempo: SQUEEZE,
    words: { ecc: 'Lower', conc: 'Shrug', top: 'Hold', pause: 'Stretch' },
    muscles: [
      { m: 'upperTraps', act: trap ? 0.9 : 0.88 },
      { m: 'forearmFlexors', act: trap ? 0.45 : 0.4 },
    ],
    pose: at,
    // the rails stay put: standing too far back moves the lifter
    drawn: (p, mode, phase) => (trap ? at(p, mode, phase) : onRails(at(p, mode, phase), at(p, 'right', phase))),
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 75));
      if (trap) {
        // the hex frame round the lifter, the high handles standing up from it, the sleeves out to the sides
        const h = barOf(P);
        const y = h[1] - 9;
        const c = h[0];
        const hex: V3[] = [
          [c + 34, y, 24],
          [c, y, 58],
          [c - 34, y, 24],
          [c - 34, y, -24],
          [c, y, -58],
          [c + 34, y, -24],
        ];
        hex.forEach((a, i) => rod(cv, a, hex[(i + 1) % 6], 1.7));
        for (const s of SIDES) {
          const k = sign(s);
          const g = P.arms[s].h;
          rod(cv, [c - 10, g[1], g[2]], [c + 10, g[1], g[2]], 1.7, cv.depth(g) - 0.5);
          for (const d of [-10, 10]) rod(cv, [c + d, g[1], g[2]], [c + d * 2.7, y, g[2]], 1.3);
          rod(cv, [c - 31, y, k * 27], [c + 31, y, k * 27], 1.3);
        }
        barbell(cv, [c, y, 0], Z, { half: 98, sleeve: 60, plates: [[74, 22.5, 4.6], [79, 22.5, 4.6]], z: -500 });
      } else smith(cv, barOf(P), { stops: lowY - 9, top: 196 });
      if (view === 'front') {
        for (const s of SIDES) {
          const sh = P.shoulder[s];
          cv.over.push(guide(cv, madd(sh, UP, -9), madd(sh, UP, 16)));
        }
        if (p > 0.85 && (mode === 'right' || mode === 'short')) cv.over.push(label(cv, P.head, mode === 'short' ? 'barely moving' : 'up to the ears', { dx: 26, dy: -2, bad: mode === 'short' }));
        if (mode === 'arms' && p > 0.4) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
      } else {
        if (mode === 'roll' && p > 0.15 && p < 0.85) cv.over.push(warn(cv, P.shoulder.R, 6.5));
        if (mode === 'far') cv.over.push(label(cv, barOf(P), 'too far', { dx: 22, dy: -10, bad: true }));
      }
    },
    readouts: [
      {
        label: 'Shoulders',
        value: (P) => P.elev.R,
        show: (v) => (Math.abs(v) < 1 ? 'Level' : `${Math.abs(Math.round(v))} cm ${v < 0 ? 'down' : 'up'}`),
        hint: (v) => (v < -1 ? 'full stretch' : v > 5 ? 'full shrug' : ''),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: trap
          ? 'Stand in the middle of the hex bar and hold the high handles, arms straight, chest tall.'
          : 'Stand close to the bar and hold it just outside your thighs, arms straight, chest tall.',
        at: startOf(SQUEEZE, 'pause') + 0.2,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] + 16, q[1] - 8];
        },
      },
      {
        title: 'Shrug',
        text: 'Shrug your shoulders straight up toward your ears and hold for a beat.',
        at: startOf(SQUEEZE, 'top') + 0.3,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.shoulder.R);
          return [q[0] - 4, q[1] - 15];
        },
      },
      {
        title: 'Lower',
        text: 'Lower for 3 seconds to a full stretch, letting the weight pull your shoulders all the way down.',
        at: startOf(SQUEEZE, 'pause') + 0.8,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 12, q[1]];
        },
      },
    ],
    mistakes: [
      trap
        ? {
            id: 'roll',
            label: 'Rolling',
            looks: 'Rolling your shoulders forward and back in a circle on each rep.',
            why: 'The weight only pulls straight down, so rolling adds wear on the joint and no work for the traps.',
            fix: 'Straight up, hold, straight down.',
          }
        : {
            id: 'far',
            label: 'Standing too far back',
            looks: 'The bar hangs out in front of you, and you lean over to reach it.',
            why: 'Your lower back has to hold the lean, and your shoulders can’t travel straight up the way the rails do.',
            fix: 'Step in until the bar brushes your thighs, then stand tall.',
          },
      trap
        ? {
            id: 'arms',
            label: 'Bending the arms',
            looks: 'Bending your elbows to pull the bar up.',
            why: 'Your biceps take part of the load, so your traps lift less.',
            fix: 'Keep your arms straight, like ropes. Only your shoulders move.',
          }
        : {
            id: 'short',
            label: 'Short reps',
            looks: 'Small shrugs that never let the shoulders drop or rise fully.',
            why: 'You miss both the stretch at the bottom and the squeeze at the top.',
            fix: 'Let the bar pull your shoulders all the way down, then shrug all the way up.',
          },
    ],
  };
}

export const trapBarShrug = makeShrug('trap');
export const smithShrug = makeShrug('smith');

/* ---------- Rack Pull ---------- */

const RACK: Tempo = [
  ['ecc', 2],
  ['pause', 0.6],
  ['conc', 1],
  ['top', 0.6],
];
const RP_GRIP = 27;
const PIN_Y = 46;

function rackTrunk(p: number, mode: string): Trunk {
  const d = 1 - smooth(p);
  const round = mode === 'round' ? sstep(0.15, 1, d) : 0;
  const back = mode === 'lean' ? sstep(0.7, 1, p) : 0;
  const lean = 52 * d - 1 - 20 * round - 11 * back;
  return trunk({
    hip: [mix(0, -27, d) + 9 * back + 5 * round, STAND_HIP - 0.6 - 14.5 * d - 1.4 * back - 3 * round, 0],
    lean,
    lumbar: 24 * round - 10 * back,
    thoracic: 20 * round - 4 * back,
    nod: -0.35 * lean,
    protract: mix(-2, 2, d),
  });
}

function rackPose(p: number, mode: string): Pose {
  const t = rackTrunk(p, mode);
  const S = midShoulders(t);
  const d = 1 - smooth(p);
  // the bar slides up close to the legs, from the pins to the top of the thighs
  const x = mix(10.5 + (mode === 'lean' ? 6 * sstep(0.7, 1, p) : 0), 13, d);
  const spec = (s: Side) => {
    const k = sign(s);
    const y = Math.max(PIN_Y, S[1] - drop(61.6, x - S[0], RP_GRIP - 18));
    return { hand: [x, y, k * RP_GRIP] as V3, elbow: [-1, 0, 0.3 * k] as V3, palm: [-1, 0, 0] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [11, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0.1 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const rackPull: Demo = {
  id: 'rack-pull',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  tempo: RACK,
  words: { ecc: 'Lower', conc: 'Stand up', pause: 'On the pins', top: 'Tall' },
  muscles: [
    { m: 'upperTraps', act: 0.8 },
    { m: 'lowerBack', act: 0.75 },
    { m: 'midBack', act: 0.6 },
    { m: 'glutes', act: 0.6 },
    { m: 'forearmFlexors', act: 0.55 },
  ],
  pose: (p, mode) => rackPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    // the rack: four posts and a pin each side, just below the knees
    for (const k of [-1, 1]) {
      for (const x of [-46, 46]) post(cv, [x, 0, k * 56], [x, 190, k * 56], 6, 'fd-eq2', -80);
      rod(cv, [-46, PIN_Y - 3.4, k * 56], [46, PIN_Y - 3.4, k * 56], 2, view === 'side' ? -70 : -79);
    }
    barbell(cv, barOf(P), Z, { half: 104, sleeve: 74, plates: [[80, 22.5, 4.6], [85, 22.5, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(rackPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (mode === 'round' && p < 0.6) cv.over.push(warn(cv, madd(P.waist, P.thorax.u, 6), 9));
      if (mode === 'lean' && p > 0.8) cv.over.push(warn(cv, P.waist, 8));
      if (p < 0.05) cv.over.push(label(cv, barOf(P), 'below knee', { dx: 25, dy: -4 }));
    }
  },
  readouts: [
    {
      label: 'Torso',
      value: (P) => (P.thorax.u[0] < 0 ? -torsoAngle(P) : torsoAngle(P)),
      show: (v) => (Math.abs(v) < 4 ? 'Upright' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'forward' : 'back'}`),
      hint: (v) => (v < -6 ? { text: 'leaning back', bad: true } : v < 4 ? 'standing tall' : ''),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Set the bar on pins or blocks just below your knees. Grip it just outside your legs and brace with a flat back.',
      at: startOf(RACK, 'pause') + 0.3,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] - 6, q[1] - 16];
      },
    },
    {
      title: 'Stand up',
      text: 'Stand up by driving your hips forward, the bar close to your legs. Finish tall with your shoulders back.',
      at: startOf(RACK, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 22, q[1]];
      },
    },
    {
      title: 'Lower',
      text: 'Push your hips back and lower the bar to the pins under control, without bouncing it.',
      at: 1,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] + 18, q[1] - 20];
      },
    },
  ],
  mistakes: [
    {
      id: 'round',
      label: 'Back rounding',
      looks: 'Your back rounds as you pull the bar off the pins.',
      why: 'A rack pull is heavier than a deadlift from the floor, and a round back puts that load on your spine.',
      fix: 'Brace and set a flat back before every rep. If it still rounds, the bar is too heavy.',
    },
    {
      id: 'lean',
      label: 'Leaning back',
      looks: 'You push your hips past the bar and lean back at the top.',
      why: 'It squeezes your lower back under a heavy bar and adds nothing for your traps.',
      fix: 'Finish standing tall, glutes tight and shoulders back, and stop there.',
    },
  ],
};
