import { ankleOver, arms, footAngles, legs, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { orbit } from '@/lib/formDemo/draw';
import type { Tempo } from '@/lib/formDemo/demo';
import { benchPad, handle, post } from '@/lib/formDemo/kit';
import { add, DEG, madd, mix, neg, smooth, solve, sstep, type V3 } from '@/lib/formDemo/math';
import { smith } from './libraryBatch4Kit';
import { dirAt } from './limbs';
import { cues, ground, hip, knee, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { block, onBack, roller, timed } from './libraryBatch8Kit';
import { foldedOver } from './redraw';

/* ---------- Smith Machine Calf Raise and Donkey Calf Raise ---------- */

const STEP = 14;
const HALF = 12;
/** Heels lowest and highest, as the foot's tilt in degrees. */
const LOW = -25;
const HIGH = 32;

/** Hip to ankle with the knee bent `bend` degrees from straight. */
const legLength = (bend: number) => 2 * 43 * Math.cos((bend / 2) * DEG);
const heelHeight = (P: Pose) => P.legs.R.heel[1] - STEP;
const heelRead = {
  label: 'Heel',
  value: heelHeight,
  show: (v: number) => (Math.abs(v) < 1 ? 'Level' : `${Math.abs(Math.round(v))} cm ${v < 0 ? 'below' : 'above'}`),
  hint: () => 'vs the step',
};

/** The balls of both feet on the step's edge, the heels at `pitch`. */
const onStep = (pitch: number) => (s: Side) => ({ foot: [0, STEP, HALF * sign(s)] as V3, ...footAngles(s, pitch, 0), knee: X });

/** The catalog asks for a 2-second hold in the stretch. */
const STRETCH: Tempo = [
  ['ecc', 3],
  ['pause', 2],
  ['conc', 1],
  ['top', 0.6],
];
const RAILS = -20;

export const smithCalfRaise = lesson({
  id: 'smith-calf-raise',
  views: [view('back', 'From behind', orbit(-40, 4)), { ...view('calves', 'Calves', orbit(-40, 4)), crop: [-52, -76, 92, 84] }],
  tempo: STRETCH,
  words: { ecc: 'Lower', pause: 'Stretch', conc: 'Rise', top: 'Squeeze' },
  muscles: [{ m: 'gastrocnemius', act: 0.9 }, { m: 'soleus', act: 0.6 }],
  pose(p, mode) {
    const pitch = mode === 'stretch' ? mix(-2, HIGH, p) : mix(LOW, HIGH, p);
    const bend = 5 + (mode === 'knees' ? 42 * (1 - smooth(p)) : 0);
    const { dir, up } = footAngles('R', pitch, 0);
    const ankle = ankleOver([0, STEP, HALF], dir, up);
    // the bar can only go straight up and down, so the body shifts under it
    const x = mix(ankle[0], RAILS + 8, 0.55) - bend * 0.12;
    const y = ankle[1] + Math.sqrt(legLength(bend) ** 2 - (x - ankle[0]) ** 2 - (HALF - 9) ** 2) - 0.2;
    const make = (lean: number) => trunk({ hip: [x, y, 0], lean, nod: -0.4 * lean });
    const t = make(solve((lean) => onBack(make(lean))[0] - RAILS, -10, 45));
    const hold = (s: Side) => ({ hand: madd(onBack(t), Z, 40 * sign(s)), elbow: [-0.6, -1, 0.3 * sign(s)] as V3, palm: X });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, onStep(pitch)('R'), onStep(pitch)('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 82);
    block(cv, [14, STEP, 0], [32, STEP, 62]);
    smith(cv, onBack(P), { top: 196, r: 20 });
  },
  readouts: [heelRead],
  steps: timed(cues(
    ['Hold the stretch', 'Drop your heels as far below the step as they go and stay there for 2 seconds.', p => p.legs.L.heel, -14, -3],
    ['Rise all the way', 'Push up onto your toes as high as you can. Only your ankles move.', p => p.legs.R.knee, 15, 2],
    ['Set up under the bar', 'Stand on a step with the bar across your upper back and only the balls of your feet on the edge.', p => p.head, -17, -4],
  ), [4, 6.2, 1.5]),
  mistakes: [
    { id: 'stretch', label: 'Skipping the stretch', looks: 'Your heels stop level with the step.', why: 'Calves grow well from being loaded while they’re stretched, and you’re leaving that out.', fix: 'Let your heels sink below the step and hold for 2 seconds before you rise.', focus: p => p.legs.R.heel },
    { id: 'knees', label: 'Bending the knees', looks: 'Your knees dip at the bottom and push the bar back up.', why: 'Your legs do the lifting, and bent knees take the gastrocnemius out of it.', fix: 'Keep your knees straight but not locked.', focus: p => p.legs.R.knee },
  ],
});

/** The height the shoulders stay at while the hips ride up and down. */
const DONKEY_SHOULDER = 112;
const PADS: V3 = [70, 82, 0];

export const donkeyCalfRaise = lesson({
  id: 'donkey-calf-raise',
  views: [view('back', 'From behind', orbit(-36, 6)), { ...view('calves', 'Calves', orbit(-36, 6)), crop: [-52, -76, 92, 84] }],
  words: { ecc: 'Lower', pause: 'Stretch', conc: 'Rise', top: 'Squeeze' },
  muscles: [{ m: 'gastrocnemius', act: 0.94 }, { m: 'soleus', act: 0.55 }],
  pose(p, mode) {
    const pitch = mix(LOW, mode === 'low' ? 5 : HIGH, p);
    const bend = 5 + (mode === 'knees' ? 46 * (1 - smooth(p)) : 0);
    const { dir, up } = footAngles('R', pitch, 0);
    const ankle = ankleOver([0, STEP, HALF], dir, up);
    const x = ankle[0] + 3 - bend * 0.25;
    const y = ankle[1] + Math.sqrt(legLength(bend) ** 2 - (x - ankle[0]) ** 2 - (HALF - 9) ** 2) - 0.2;
    const make = (lean: number) => trunk({ hip: [x, y, 0], lean, nod: -22 });
    const t = make(solve((lean) => make(lean).shoulder.R[1] - DONKEY_SHOULDER, 40, 120));
    const hold = (s: Side) => ({ hand: [PADS[0] + 6, PADS[1] + 9, 17 * sign(s)] as V3, elbow: [-0.5, -1, 0.35 * sign(s)] as V3, palm: [0, 0, -sign(s)] as V3 });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, onStep(pitch)('R'), onStep(pitch)('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, 22, 96);
    block(cv, [14, STEP, 0], [32, STEP, 56]);
    // forearm pad and handles on the front column
    post(cv, [92, 0, 0], [92, 146, 0], 8, 'fd-eq2', -90);
    post(cv, [24, 2, 0], [98, 2, 0], 6, 'fd-eq2', -91);
    benchPad(cv, [PADS[0] - 12, PADS[1] - 2, 0], X, Y, 30, 46, 6, -24);
    post(cv, [PADS[0] - 4, PADS[1] - 8, 0], [92, PADS[1] - 8, 0], 6, 'fd-eq2', -88);
    for (const s of SIDES) handle(cv, P.arms[s].h, Y, 7);
    // the load: a pad over the hips on a lever from the same column
    const pad = madd(madd(P.hip, P.pelvis.f, -13), P.pelvis.u, 3);
    benchPad(cv, madd(pad, P.pelvis.f, -7), P.pelvis.u, neg(P.pelvis.f), 24, 34, 7, cv.depth(P.hip) + 14);
    const above = madd(pad, P.pelvis.f, -9);
    post(cv, [92, 140, 0], above, 5, 'fd-eq', cv.depth(P.waist) - 14);
  },
  readouts: [heelRead, { label: 'Knee angle', value: knee }],
  steps: cues(
    ['Deep stretch', 'Lower your heels well below the block and pause there with your knees straight.', p => p.legs.L.heel, -14, -3],
    ['Rise high', 'Push through the balls of your feet and lift your heels as high as they go.', p => p.legs.R.knee, 16, 2],
    ['Bend over the pad', 'Lean on the front pad with your hips bent and the load resting over your hips.', p => p.hip, -24, -6],
  ),
  mistakes: [
    { id: 'knees', label: 'Bending the knees', looks: 'Your knees bend as you lower, then straighten to push up.', why: 'Bent knees slacken the gastrocnemius, the muscle this lift is for.', fix: 'Keep your knees straight from the first rep to the last.', focus: p => p.legs.R.knee },
    { id: 'low', label: 'Half a rise', looks: 'Your heels stop just above the block.', why: 'You leave out the top half, where the calf squeezes hardest.', fix: 'Use less weight and lift your heels as high as they go.', focus: p => p.legs.R.heel },
  ],
});

/* ---------- 45° Back Extension ---------- */

const SLOPE = 45;
const down45 = dirAt(180 + SLOPE);
/** Out of the front of the legs, toward the pad. */
const front45 = dirAt(SLOPE - 90);
const BX_HIP: V3 = [2, 88, 0];

const crossed = (t: Trunk) => {
  const hold = (s: Side) => {
    const k = sign(s);
    return { hand: madd(madd(madd(t.waist, t.thorax.u, 17), t.thorax.f, 22.5), t.thorax.r, -8 * k), elbow: add(neg(t.thorax.u), [0, 0, 1.1 * k]), palm: neg(t.thorax.f) };
  };
  return arms(t, hold('R'), hold('L'));
};

export const backExtension = lesson({
  id: 'back-extension',
  views: [view('side', 'Side', orbit(0, 18))],
  words: { ecc: 'Hinge down', conc: 'Raise', top: 'Squeeze' },
  muscles: [{ m: 'hamstrings', act: 0.84 }, { m: 'glutes', act: 0.76 }, { m: 'lowerBack', act: 0.7 }],
  pose(p, mode) {
    const d = smooth(1 - p);
    const high = mode === 'pad' ? 1 : 0;
    // with the pad too high the pelvis can't tip, so the spine bends instead
    const lean = high ? 45 + 14 * d : mix(45, 121, d);
    const over = mode === 'over' ? 34 * sstep(0.55, 1, p) : 0;
    const t = trunk({ hip: BX_HIP, lean: lean - 0.25 * over, lumbar: high * 44 * d - 0.75 * over, thoracic: high * 26 * d, nod: mix(-4, -14, d) });
    const foot = (s: Side) => ({ ankle: add(madd(BX_HIP, down45, 85.4), [0, 0, 12 * sign(s)]), dir: front45, up: neg(down45), knee: front45 });
    return pose(t, crossed(t), legs(t, foot('R'), foot('L')));
  },
  redraw: (P) => foldedOver(P),
  scene({ cv, pose: P, mode }) {
    ground(cv, -14, 92);
    const up = neg(front45);
    // the pad sits just below the hips; the mistake has it up on the belly
    const shift = mode === 'pad' ? -13 : 12;
    const pad = madd(madd(BX_HIP, down45, shift), front45, mode === 'pad' ? 14 : 9.5);
    benchPad(cv, pad, down45, up, 26, 36, 8, -30);
    const under = madd(pad, front45, 8);
    post(cv, [under[0] + 4, 0, 0], under, 7, 'fd-eq2', -46);
    const sole = madd(madd(P.legs.R.ankle, down45, 9), front45, 6);
    const plate: V3 = [sole[0], sole[1], 0];
    benchPad(cv, plate, front45, neg(down45), 34, 48, 3, -44);
    post(cv, [plate[0] + 4, 3, 0], [under[0] + 4, 3, 0], 7, 'fd-eq2', -50);
    post(cv, [plate[0] + 2, 0, 0], madd(plate, down45, 4), 7, 'fd-eq2', -49);
    post(cv, [plate[0] + 4, 3, 0], under, 6, 'fd-eq2', -48);
    // the rollers behind the ankles
    const back: V3 = [P.legs.R.ankle[0], P.legs.R.ankle[1], 0];
    roller(cv, madd(madd(back, front45, -8), down45, -5), 22, 4.4, cv.depth(back) + 14);
  },
  readouts: [{ label: 'Hip angle', value: hip, hint: (v, mode) => (v > 160 && mode !== 'pad' ? 'straight' : '') }],
  steps: cues(
    ['Hinge to the stretch', 'Lower your chest with a flat back until your hamstrings stretch. For more glutes, round your upper back and turn your feet out.', p => p.legs.R.knee, -15, -13],
    ['Raise to straight', 'Squeeze your glutes and lift until your body is one straight line, no further.', p => p.hip, -15, -19],
    ['Pad below the hips', 'Set the pad just below your hips so they can bend freely. Hold a plate once you’re stronger.', p => p.legs.R.knee, 17, 13],
  ),
  mistakes: [
    { id: 'over', label: 'Going past straight', looks: 'Your chest keeps lifting and your lower back bends backward.', why: 'Your hips are already straight, so the extra range comes from your spine.', fix: 'Stop when your body makes one straight line.', focus: p => p.neck },
    { id: 'pad', label: 'Pad too high', looks: 'The pad presses into your belly, so your back curls instead of your hips bending.', why: 'Your hamstrings and glutes barely stretch, and your lower back does the work.', fix: 'Lower the pad until it sits just below your hip crease.', focus: p => p.waist },
  ],
});
