import { arms, footAngles, leg, pose, sign, trunk, type LegSpec, type Side, type Trunk } from '@/lib/formDemo/body';
import { orbit } from '@/lib/formDemo/draw';
import type { PhaseKind, Tempo } from '@/lib/formDemo/demo';
import { dumbbell } from '@/lib/formDemo/kit';
import { angleBetween, mix, sstep, type V3 } from '@/lib/formDemo/math';
import { bendSpine, hangArm, timed } from './libraryBatch9Kit';
import { cues, ground, lesson, view, X, Y } from './libraryBatch5Guide';
import { apart, toesFlat } from './redraw';

/**
 * Loaded carries, walked on the spot: one rep is a step with each foot. The
 * right foot is in front at the top of the rep and the left at the bottom.
 */
const WALK: Tempo = [
  ['ecc', 0.7],
  ['pause', 0.06],
  ['conc', 0.7],
  ['top', 0.06],
];

/** One foot, `u` of the way back under the body (on the floor) or forward again (in the air). */
function step(s: Side, u: number, planted: boolean, reach: number, x: number): LegSpec {
  const z = 8 * sign(s);
  if (planted) return { foot: [x + mix(reach, -reach, u), 0, z], ...footAngles(s, 27 * sstep(0.62, 1, u), 5), knee: X };
  return { foot: [x + mix(-reach, reach, u), 7.5 * Math.sin(Math.PI * u), z], ...footAngles(s, 27 * (1 - sstep(0.1, 0.7, u)), 5), knee: X };
}

function walk(t: Trunk, p: number, phase: PhaseKind, reach: number) {
  // p falls from 1 to 0 as the right foot travels back, then climbs as it swings forward
  const rightDown = phase === 'ecc' || phase === 'pause';
  return {
    R: leg(t, 'R', rightDown ? step('R', 1 - p, true, reach, 9) : step('R', p, false, reach, 9)),
    L: leg(t, 'L', rightDown ? step('L', 1 - p, false, reach, 9) : step('L', p, true, reach, 9)),
  };
}

/** The hips ride highest as the feet pass each other. */
const hipAt = (p: number, reach: number): V3 => [-1, 92.4 - 0.0085 * reach * reach * (1 - Math.sin(Math.PI * p)), 0];
const SHORT = 15;
const LONG = 33;
const tilt = { label: 'Torso from upright', value: (P: { thorax: { u: V3 } }) => angleBetween(P.thorax.u, Y) };

export const farmerCarry = lesson({
  id: 'farmer-carry',
  views: [view('front', 'Three-quarter', orbit(40, 5)), view('back', 'From behind', orbit(-66, 6))],
  tempo: WALK,
  words: { ecc: 'Step', pause: 'Step', conc: 'Step', top: 'Step' },
  muscles: [{ m: 'forearmFlexors', act: 0.9 }, { m: 'upperTraps', act: 0.74 }, { m: 'obliques', act: 0.45 }],
  pose(p, mode, phase: PhaseKind) {
    const reach = mode === 'long' ? LONG : SHORT;
    const slump = mode === 'slump' ? 1 : 0;
    const t = trunk({ hip: hipAt(p, reach), lean: 2 + 8 * slump, lumbar: 8 * slump, thoracic: 24 * slump, protract: 4 * slump, nod: -10 * slump });
    return pose(t, arms(t, hangArm(t, 'R', -1, 0.13), hangArm(t, 'L', -1, 0.13)), walk(t, p, phase, reach));
  },
  scene({ cv, pose: P }) {
    ground(cv, 4, 74);
    dumbbell(cv, P.arms.R.h, X, { r: 9, half: 15 });
    dumbbell(cv, P.arms.L.h, X, { r: 9, half: 15 });
  },
  readouts: [tilt],
  steps: timed(cues(
    ['Grip hard', 'Hold a heavy dumbbell or handle in each hand. Set them down before your grip opens.', p => p.arms.R.h, -17, 13],
    ['Tall and level', 'Stand tall with your stomach braced and your shoulders level.', p => p.head, -17, -6],
    ['Short, quick steps', 'Walk with short, quick steps. Each step counts as a rep.', p => p.hip, 34, 62],
  ), [0.73, 1.49, 0.35]),
  mistakes: [
    { id: 'slump', label: 'Shoulders rolling forward', looks: 'The weights pull your shoulders down and your chest drops.', why: 'You hang off your joints, and your traps and trunk stop holding the load.', fix: 'Stand tall with your chest up. Go lighter if you can’t stay there.', focus: p => p.neck },
    { id: 'long', label: 'Long strides', looks: 'Your feet land far in front of you and your body bobs.', why: 'The weights start to swing, and it’s harder to stay braced.', fix: 'Take shorter, quicker steps so your feet land under you.', focus: p => p.legs.R.ankle },
  ],
});

export const suitcaseCarry = lesson({
  id: 'suitcase-carry',
  views: [view('front', 'Front', orbit(98, 4))],
  tempo: WALK,
  words: { ecc: 'Step', pause: 'Step', conc: 'Step', top: 'Step' },
  muscles: [{ m: 'obliques', act: 0.85, side: 'L' }, { m: 'forearmFlexors', act: 0.7, side: 'R' }, { m: 'upperTraps', act: 0.45, side: 'R' }],
  pose(p, mode, phase: PhaseKind) {
    const lean = mode === 'toward' ? 17 : mode === 'away' ? -17 : 0;
    const flat = trunk({ hip: hipAt(p, SHORT), lean: 2 });
    const t = lean ? bendSpine(flat, lean) : flat;
    // the empty arm swings a little against the legs
    return pose(t, arms(t, hangArm(t, 'R', -1, 0.14), hangArm(t, 'L', mix(-13, 11, p), 0.3)), walk(t, p, phase, SHORT));
  },
  // the dumbbell clears the thigh, and the toes bend as the back foot pushes off
  redraw: (P) => toesFlat(apart(P, 33, { sides: ['R'], least: true })),
  scene({ cv, pose: P }) {
    ground(cv, 4, 74);
    dumbbell(cv, P.arms.R.h, X, { r: 9.5, half: 15 });
  },
  readouts: [{ label: 'Lean to the side', value: (P) => angleBetween(P.pelvis.u, P.thorax.u), hint: (v) => (v > 6 ? { text: 'leaning', bad: true } : 'level') }],
  steps: timed(cues(
    ['One heavy weight', 'Hold one heavy dumbbell or kettlebell at your side. Switch hands halfway.', p => p.arms.R.h, -17, 12],
    ['Hold yourself upright', 'Brace the side opposite the weight so your shoulders stay level.', p => p.waist, 36, 0],
    ['Walk tall', 'Walk with steady steps, without leaning toward the weight or away from it.', p => p.head, -16, -7],
  ), [0.73, 1.49, 0.35]),
  mistakes: [
    { id: 'toward', label: 'Tipping toward the weight', looks: 'The weight pulls that shoulder down and your body bends over it.', why: 'Your far side has stopped holding you up, which is the whole job here.', fix: 'Squeeze the opposite side of your waist until your shoulders are level.', focus: p => p.neck },
    { id: 'away', label: 'Leaning away', looks: 'You tip your body to the empty side to balance the weight.', why: 'Leaning puts the weight under you, so your obliques have less to resist.', fix: 'Keep your head over your hips. Use a lighter weight if you have to lean.', focus: p => p.shoulder.L },
  ],
});
