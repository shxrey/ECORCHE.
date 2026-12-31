import { arms, footAngles, handOnHip, leg, pose, sign, SIDES, stance, trunk, type ArmSpec, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { orbit } from '@/lib/formDemo/draw';
import type { Tempo } from '@/lib/formDemo/demo';
import { barbell, cableLine, column, dumbbell, rope } from '@/lib/formDemo/kit';
import { add, angleBetween, clamp, madd, mix, mix3, norm, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { barOf, smith } from './libraryBatch4Kit';
import { dirAt, legDirs } from './limbs';
import { cues, ground, hip, knee, lesson, view, X, Y } from './libraryBatch5Guide';
import { hangArm, kettlebell, onBar, shinLine, timed } from './libraryBatch9Kit';
import { toesUp } from './redraw';

const torso = (P: Pose) => angleBetween(P.thorax.u, Y);
const kneeRead = { label: 'Knee angle', value: knee };
const torsoRead = { label: 'Torso from upright', value: torso };

interface Hinge {
  lean: number;
  back?: number;
  drop?: number;
  lumbar?: number;
  thoracic?: number;
}

/** Hips pushed back over soft knees: d = 0 standing tall, 1 = the bottom of the hinge. */
const hinge = (d: number, { lean, back = 27, drop = 8.5, lumbar = 0, thoracic = 0 }: Hinge): Trunk =>
  trunk({ hip: [mix(-1, -back, d), 93.2 - drop * d, 0], lean: lean * d, lumbar: lumbar * d, thoracic: thoracic * d, nod: -0.32 * (lean + lumbar + thoracic) * d });

/* ---------- Single-Leg Romanian Deadlift ---------- */

export const singleLegRdl = lesson({
  id: 'single-leg-rdl',
  views: [view('back', 'From behind', orbit(-40, 20)), view('side', 'Glutes', orbit(12, 24))],
  words: { ecc: 'Hinge', conc: 'Stand' },
  muscles: [{ m: 'hamstrings', act: 0.86, side: 'R' }, { m: 'glutes', act: 0.78, side: 'R' }],
  pose(p, mode) {
    const d = smooth(1 - p);
    const round = mode === 'round' ? d : 0;
    const open = mode === 'open' ? 32 * d : 0;
    const lean = 80 * d - 26 * round;
    const spec = { lean, bend: open, lumbar: 26 * round, thoracic: 22 * round, nod: -20 * d };
    // the standing hip stays put; the free hip turns about it when the pelvis opens
    const base = trunk({ ...spec, hip: [0, 0, 0] });
    const flat = trunk({ ...spec, bend: 0, hip: [0, 0, 0] });
    const t = trunk({ ...spec, hip: add([mix(0, -17, d), mix(93.2, 90, d), 0], sub(flat.hipJoint.R, base.hipJoint.R)) });
    const stand = leg(t, 'R', { foot: [14, 0, 8], ...footAngles('R', 0, 4), knee: X });
    const line = -90 - (lean + 26 * round) * 0.97;
    const free = legDirs(t, 'L', dirAt(line + 3, -0.05 - open / 90), dirAt(line - mix(24, 5, d), -0.03 - open / 160));
    return pose(t, arms(t, handOnHip(t, 'R'), hangArm(t, 'L')), { R: stand, L: leg(t, 'L', free) });
  },
  // the free toes tip up to clear the floor
  redraw: (P) => toesUp(P, 'L', 14 * sstep(24, 12, P.legs.L.ankle[1])),
  scene({ cv, pose: P }) {
    ground(cv, -8, 96);
    dumbbell(cv, P.arms.L.h, X, { r: 7.5 });
  },
  readouts: [{ label: 'Standing hip', value: hip }, torsoRead],
  steps: cues(
    ['Hinge to the stretch', 'Fold over your standing leg until its hamstring stretches, with that knee soft.', p => p.legs.R.knee, -15, 9],
    ['Stand back up', 'Push the floor away and drive your hip forward to stand tall.', p => p.head, 5, -19],
    ['Free leg in line', 'Hold the dumbbell opposite your standing leg. The free leg rises behind you in line with your torso.', p => p.legs.L.ankle, -6, -16],
  ),
  mistakes: [
    { id: 'open', label: 'Hips opening', looks: 'Your free hip and knee turn up and out to the side.', why: 'Your body twists, and the standing hip stops doing its share.', fix: 'Point your free toes at the floor and keep both hips level.', focus: p => p.legs.L.knee },
    { id: 'round', label: 'Rounding the back', looks: 'Your back curls to get the dumbbell lower.', why: 'The reach comes from your spine, so your hamstring stretches less.', fix: 'Stop where your back starts to round and stay long from head to heel.', focus: p => p.neck },
  ],
});

/* ---------- B-Stance Dumbbell RDL ---------- */

export const kickstandRdl = lesson({
  id: 'kickstand-rdl',
  views: [view('back', 'From behind', orbit(-38, 12)), view('side', 'Glutes', orbit(12, 24))],
  words: { ecc: 'Hinge', conc: 'Stand' },
  muscles: [{ m: 'hamstrings', act: 0.86, side: 'R' }, { m: 'glutes', act: 0.74, side: 'R' }],
  pose(p, mode) {
    const d = smooth(1 - p);
    const squat = mode === 'squat' ? d : 0;
    const flat = mode === 'back' ? 1 : 0;
    const t = hinge(d, { lean: 66 - 24 * squat, back: 25 - 9 * squat + 9 * flat, drop: 8.5 + 25 * squat + 6 * flat });
    const front = leg(t, 'R', { foot: [15, 0, 12], ...footAngles('R', 0, 4), knee: X });
    // the back foot is only a prop: toes down, heel up
    const rear = leg(t, 'L', { foot: [-9, 0.5, -12], ...footAngles('L', mix(38, 6, flat), 4), knee: X });
    return pose(t, arms(t, hangArm(t, 'R', 6 * d), hangArm(t, 'L', 6 * d)), { R: front, L: rear });
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 78);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { r: 7.5 });
  },
  readouts: [{ label: 'Front knee', value: knee }, torsoRead],
  steps: cues(
    ['Hinge on the front leg', 'Push your hips back until the front hamstring stretches, dumbbells close to your legs.', p => p.waist, -18, -15],
    ['Stand through the front foot', 'Drive the front foot into the floor and bring your hips forward to stand.', p => p.legs.R.toe, 14, -4],
    ['Kickstand foot', 'Set the other foot half a step back on its toes. It only helps you balance. Both legs make one set.', p => p.legs.L.heel, -14, 1],
  ),
  mistakes: [
    { id: 'back', label: 'Loading the back foot', looks: 'Your back heel drops and you sit onto that leg.', why: 'The weight splits between both legs, so the front one gets less work.', fix: 'Keep the back heel up and most of your weight on the front foot.', focus: p => p.legs.L.heel },
    { id: 'squat', label: 'Turning it into a squat', looks: 'Your front knee bends a lot and your hips drop down.', why: 'Your quads take over and the hamstring never gets its stretch.', fix: 'Keep the front knee softly bent and send your hips back, not down.', focus: p => p.legs.R.knee },
  ],
});

/* ---------- Smith Machine RDL and Snatch-Grip RDL ---------- */

const SMITH_X = 11;
const over = (s: Side, hand: V3): ArmSpec => ({ hand, elbow: [-1, 0, 0.2 * sign(s)], palm: [-1, 0, 0] });

export const smithRdl = lesson({
  id: 'smith-rdl',
  views: [view('back', 'From behind', orbit(-44, 18))],
  words: { ecc: 'Hinge', conc: 'Drive' },
  muscles: [{ m: 'hamstrings', act: 0.86 }, { m: 'glutes', act: 0.68 }, { m: 'lowerBack', act: 0.5 }],
  pose(p, mode) {
    const d = smooth(mode === 'short' ? 0.42 * (1 - p) : 1 - p);
    const away = mode === 'away' ? -17 : 0;
    const o = hinge(d, { lean: 68 });
    const t = away ? trunk({ hip: add(o.hip, [away, 0, 0]), lean: 68 * d + 5, nod: -21 * d }) : o;
    // the rails hold the bar on one upright line
    const hold = (s: Side) => over(s, onBar(t, s, SMITH_X, 24));
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13 + away, 12, 6));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 92);
    smith(cv, barOf(P), { top: 178, r: 20 });
  },
  readouts: [torsoRead, kneeRead],
  steps: cues(
    ['Hips back to the stretch', 'Push your hips back over soft knees until your hamstrings stretch.', p => p.hip, -20, -8],
    ['Drive your hips forward', 'Push your hips to the bar to stand tall, and squeeze your glutes.', p => p.head, 17, -6],
    ['Close to the bar', 'Stand close enough that the bar slides down along your thighs. Feet hip width.', p => p.legs.R.toe, 14, -5],
  ),
  mistakes: [
    { id: 'away', label: 'Standing too far back', looks: 'Your feet are well behind the bar and your arms reach for it.', why: 'The bar pulls you forward, and your lower back works to hold it off your legs.', fix: 'Step in until the bar touches your thighs before the first rep.', focus: p => p.legs.R.ankle },
    { id: 'short', label: 'Stopping early', looks: 'The bar turns around above your knees.', why: 'Your hamstrings never reach the stretch this lift is for.', fix: 'Keep pushing your hips back until you feel the stretch, as long as your back stays flat.', focus: p => p.arms.R.h },
  ],
});

export const snatchGripRdl = lesson({
  id: 'snatch-grip-rdl',
  views: [view('back', 'From behind', orbit(-46, 18))],
  words: { ecc: 'Hinge', conc: 'Drive' },
  muscles: [{ m: 'hamstrings', act: 0.88 }, { m: 'glutes', act: 0.7 }, { m: 'midBack', act: 0.62 }, { m: 'lowerBack', act: 0.55 }],
  pose(p, mode) {
    const d = smooth(1 - p);
    const round = mode === 'round' ? 1 : 0;
    const t = hinge(d, { lean: 76 - 26 * round, back: 30 - 8 * round, drop: 10, lumbar: 20 * round, thoracic: 28 * round });
    const legs = stance(t, 13, 12, 7);
    // the wide grip holds the bar higher on the legs, so the hips have to fold further to lower it
    const hold = (s: Side) => {
      let x = SMITH_X;
      for (let i = 0; i < 5; i++) x = shinLine(legs.R, onBar(t, s, x, 45)[1]);
      return over(s, onBar(t, s, x + (mode === 'drift' ? 15 * d : 0), 45));
    };
    return pose(t, arms(t, hold('R'), hold('L')), legs);
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 92);
    barbell(cv, barOf(P), [0, 0, 1], { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] });
  },
  readouts: [torsoRead, kneeRead],
  steps: cues(
    ['Fold to the stretch', 'Push your hips back over soft knees until your hamstrings stretch, with your back flat.', p => p.hip, -21, -8],
    ['Hips forward', 'Drive your hips forward to stand, with the bar close to your thighs all the way.', p => p.head, 18, -6],
    ['Wide grip, tight back', 'Take the bar about as wide as for a snatch and pull your shoulder blades down to hold it.', p => p.arms.R.h, -5, 18],
  ),
  mistakes: [
    { id: 'drift', label: 'Bar drifting away', looks: 'The bar hangs out in front of your shins.', why: 'Your lower back carries it, and your grip and upper back give out early.', fix: 'Keep your lats tight and let the bar brush your thighs.', focus: p => p.arms.R.h },
    { id: 'round', label: 'Upper back caving in', looks: 'Your shoulders round forward and your back curls.', why: 'You lose the flat back that lets your hips do the folding.', fix: 'Squeeze your shoulder blades down and back, and go lighter if you can’t hold it.', focus: p => p.neck },
  ],
});

/* ---------- Conventional Deadlift ---------- */

const PLATE_R = 22.5;
const PULL_X = 11;

export const conventionalDeadlift = lesson({
  id: 'conventional-deadlift',
  views: [view('back', 'From behind', orbit(-44, 18)), view('side', 'Side', orbit(6, 2))],
  words: { ecc: 'Lower', pause: 'Set', conc: 'Pull', top: 'Stand tall' },
  muscles: [{ m: 'glutes', act: 0.86 }, { m: 'lowerBack', act: 0.78 }, { m: 'hamstrings', act: 0.72 }, { m: 'quads', act: 0.55 }, { m: 'upperTraps', act: 0.45 }],
  pose(p, mode) {
    // The knees open first; the back keeps its angle until the bar is at the knees.
    const early = mode === 'hips' ? 16 * Math.sin(Math.PI * clamp(p / 0.7, 0, 1)) : 0;
    const round = mode === 'round' ? 1 - sstep(0.3, 1, p) : 0;
    const ahead = mix(4, -11, sstep(0.1, 1, p));
    const drop = Math.sqrt(61.6 ** 2 - ahead ** 2 - 36);
    const bar = mix(PLATE_R, 80.6, p);
    // the shoulders sit an arm's length above the bar, and the hips follow from the lean
    const make = (lean: number) => {
      const spec = { lean, lumbar: 24 * round, thoracic: 22 * round, nod: -0.38 * lean - 8 * round };
      const o = trunk({ ...spec, hip: [0, 0, 0] });
      return trunk({ ...spec, hip: [PULL_X + ahead - o.shoulder.R[0], bar + drop - o.shoulder.R[1], 0] });
    };
    const lean = 71 * (1 - sstep(0.16, 1, p)) - 24 * round;
    let t = make(lean + early);
    // hips that shoot up stop where the legs run out
    for (let less = 1; less <= early && Math.hypot(t.hip[0] - 5, t.hip[1] - 9) > 86.5; less++) t = make(lean + early - less);
    const hold = (s: Side) => over(s, [PULL_X, bar, 24 * sign(s)]);
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13, 13, 8));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 92);
    barbell(cv, barOf(P), [0, 0, 1], { half: 96, sleeve: 70, plates: [[75, PLATE_R, 4.6]] });
  },
  readouts: [torsoRead, kneeRead],
  steps: cues(
    ['Set up tight', 'Bar over your mid-foot, hands just outside your knees. Flatten your back and pull the slack out of the bar.', p => p.head, 6, -19],
    ['Push the floor away', 'Drive through your whole foot, then bring your hips forward to stand tall.', p => p.hip, -21, -4],
    ['Lower it close', 'Send your hips back first and keep the bar against your legs all the way to the floor.', p => p.legs.R.toe, 15, -4],
  ),
  mistakes: [
    { id: 'round', label: 'Rounding the back', looks: 'Your back curls as the bar leaves the floor.', why: 'Your spine bends under the heaviest part of the lift instead of staying braced.', fix: 'Take a big breath, tighten your lats and flatten your back before you pull. Go lighter if it won’t stay flat.', focus: p => p.waist },
    { id: 'hips', label: 'Hips shooting up', looks: 'Your hips rise before the bar does, and your chest drops.', why: 'Your legs are straight too soon, so your back has to finish the pull alone.', fix: 'Push the floor away and let your hips and shoulders rise together.', focus: p => p.hip },
  ],
});

/* ---------- Cable Pull-Through ---------- */

const LOW_PULLEY: [number, number] = [-88, 13];

export const cablePullThrough = lesson({
  id: 'cable-pull-through',
  views: [view('back', 'From behind', orbit(-42, 22))],
  words: { ecc: 'Hinge', conc: 'Drive', top: 'Squeeze' },
  muscles: [{ m: 'glutes', act: 0.86 }, { m: 'hamstrings', act: 0.64 }, { m: 'lowerBack', act: 0.35 }],
  pose(p, mode) {
    const d = smooth(1 - p);
    const squat = mode === 'squat' ? d : 0;
    const t = hinge(d, { lean: 64 - 28 * squat, back: 27 - 9 * squat, drop: 9 + 29 * squat });
    const lift = mode === 'arms' ? smooth(p) : 0;
    const hold = (s: Side): ArmSpec => {
      const k = sign(s);
      // the hands ride between the thighs at the bottom and stop in front of the hips at the top
      const low: V3 = add(t.hip, [16 - 2 * squat, -26 + 11 * squat, 4 * k]);
      const high: V3 = [15, 84 + 22 * lift, 5 * k];
      return { hand: mix3(high, low, d), elbow: [-0.7, -0.1 * (1 - lift), 0.7 * k], palm: [0, 0, -k] };
    };
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13, 20, 12));
  },
  scene({ cv, pose: P }) {
    ground(cv, -26, 88);
    const pulley = column(cv, LOW_PULLEY[0], 0, LOW_PULLEY[1], [5, 0, 0], 170);
    const mid = barOf(P);
    const clip = madd(mid, norm(sub(pulley, mid)), 20);
    cableLine(cv, pulley, clip, -4);
    rope(cv, clip, [P.arms.R.h, P.arms.L.h]);
  },
  readouts: [torsoRead, kneeRead],
  steps: cues(
    ['Reach back', 'Hinge until your hamstrings stretch and let the rope travel back between your thighs.', p => p.head, 12, -14],
    ['Drive to tall', 'Push your hips forward to stand tall and squeeze your glutes. Your arms only hold on.', p => p.hip, -21, -7],
    ['Set up', 'Face away from a low pulley with the rope between your legs, and step out until the cable is tight.', p => p.legs.R.toe, 14, -4],
  ),
  mistakes: [
    { id: 'squat', label: 'Squatting', looks: 'Your knees bend a lot and your hips drop straight down.', why: 'Your quads take the work the glutes and hamstrings should get.', fix: 'Keep your knees soft and push your hips back toward the pulley.', focus: p => p.legs.R.knee },
    { id: 'arms', label: 'Pulling with your arms', looks: 'Your elbows bend and your hands rise in front of you.', why: 'Your arms move the weight instead of your hips.', fix: 'Leave your arms long and let your hips bring the rope through.', focus: p => p.arms.R.h },
  ],
});

/* ---------- Kettlebell Swing ---------- */

const SWING: Tempo = [
  ['ecc', 0.85],
  ['pause', 0.1],
  ['conc', 0.55],
  ['top', 0.2],
];

export const kettlebellSwing = lesson({
  id: 'kettlebell-swing',
  views: [view('back', 'From behind', orbit(-44, 18))],
  tempo: SWING,
  words: { ecc: 'Let it fall', pause: 'Hike', conc: 'Snap', top: 'Float' },
  muscles: [{ m: 'glutes', act: 0.86 }, { m: 'hamstrings', act: 0.7 }, { m: 'lowerBack', act: 0.45 }],
  pose(p, mode) {
    // The hips finish early and the bell floats on; on the way down the arms fall first.
    const d = 1 - smooth(clamp(p / 0.62, 0, 1));
    const squat = mode === 'squat' ? d : 0;
    const t = hinge(d, { lean: 64 - 30 * squat, back: 26 - 10 * squat, drop: 9 + 28 * squat });
    const lift = mode === 'arms' ? sstep(0.35, 1, p) : 0;
    const a = mix(-122 + 12 * squat, -12, smooth(p)) + 34 * lift;
    const hold = (s: Side) => {
      const k = sign(s);
      // both hands share one handle, so the arms angle in
      const hand = madd([t.shoulder.R[0], t.shoulder.R[1], 3.5 * k] as V3, dirAt(a), 59 - 11 * lift);
      return { hand, elbow: add(dirAt(a - 90), [0, 0, 0.7 * k]) as V3, palm: dirAt(a - 90) };
    };
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13, 21, 14));
  },
  scene({ cv, pose: P }) {
    ground(cv, 8, 92);
    const h = barOf(P);
    const s = mix3(P.shoulder.R, P.shoulder.L, 0.5);
    kettlebell(cv, h, norm(sub(h, s)));
  },
  readouts: [torsoRead, { label: 'Arms from hanging', value: (P) => angleBetween(sub(P.arms.R.h, P.arms.R.s), [0, -1, 0]) }],
  steps: timed(cues(
    ['Hike it back', 'Hike the bell between your thighs with a flat back and soft knees.', p => p.hip, -21, -8],
    ['Snap your hips', 'Drive your hips forward hard. The bell floats to chest height and your arms only guide it.', p => p.head, -17, -6],
    ['Let it fall', 'Wait for the bell to drop toward your hips, then fold into the next rep.', p => p.legs.R.toe, 15, -4],
  ), [0.9, 1.6, 0.45]),
  mistakes: [
    { id: 'squat', label: 'Squatting the swing', looks: 'Your knees bend deep and your chest stays up.', why: 'Your quads push the bell up and your hips lose the snap.', fix: 'Send your hips back, not down, and keep your shins close to upright.', focus: p => p.legs.R.knee },
    { id: 'arms', label: 'Lifting with your arms', looks: 'Your elbows bend and you raise the bell above your shoulders.', why: 'Your shoulders do the work your hips should do.', fix: 'Relax your arms and let the hip snap decide how high the bell goes.', focus: p => p.arms.R.h },
  ],
});

