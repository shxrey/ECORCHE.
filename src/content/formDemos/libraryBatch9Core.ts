import { arms, leg, legs, pose, sign, stance, swingPose, trunk, type ArmSpec, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { box, orbit, path } from '@/lib/formDemo/draw';
import type { PhaseKind } from '@/lib/formDemo/demo';
import { cableLine, column, dumbbell, handle, post, rod, rope } from '@/lib/formDemo/kit';
import { add, angleBetween, madd, mix, mix3, neg, norm, rot, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { dirAt, legDirs, toward } from './limbs';
import { cues, ground, hip, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { bendSpine, hangArm, plate, roller } from './libraryBatch9Kit';
import { apart, releg } from './redraw';

/** Abs and obliques: curls of the spine on a bench, a bar and a cable, then turning and side bending. */

const curl = (P: Pose) => angleBetween(P.pelvis.u, P.thorax.u);
const curlRead = { label: 'Spine curl', value: curl };
/** The trunk moved so the middle of its shoulders is at `at`. */
function hungFrom(spec: Omit<Parameters<typeof trunk>[0], 'hip'>, at: V3): Trunk {
  const o = trunk({ ...spec, hip: [0, 0, 0] });
  return trunk({ ...spec, hip: sub(at, mix3(o.shoulder.R, o.shoulder.L, 0.5)) });
}

/* ---------- Incline Reverse Crunch ---------- */

const SLOPE = 30;
const SEAT: V3 = [16, 50, 0];

export const inclineReverseCrunch = lesson({
  id: 'incline-reverse-crunch',
  views: [view('angle', 'Three-quarter', orbit(30, 14))],
  words: { ecc: 'Lower', conc: 'Curl up' },
  muscles: [{ m: 'lowerAbs', act: 0.88 }, { m: 'obliques', act: 0.5 }, { m: 'hipFlexors', act: 0.45 }],
  pose(p, mode) {
    const q = smooth(p);
    const lie = trunk({ hip: SEAT, lean: SLOPE - 90 });
    const c = mode === 'knees' ? 0 : 46 * sstep(0.2, 1, q);
    const low = mode === 'drop' ? 1 - sstep(0, 0.55, q) : 0;
    // the upper back stays on the pad while the pelvis curls off it
    const t = hungFrom({ lean: SLOPE - 90 - c + 9 * low, lumbar: 0.72 * c - 15 * low, thoracic: 0.28 * c + 6 * low, nod: 10 }, mix3(lie.shoulder.R, lie.shoulder.L, 0.5));
    const thigh = mix(52 - 44 * low, 112 + 0.4 * c, q);
    const shin = thigh - mix(88 - 30 * low, 112, q);
    const u = lie.pelvis.u;
    const top = madd(madd(SEAT, u, 80), lie.pelvis.f, -9);
    const hold = (s: Side): ArmSpec => ({ hand: madd(top, Z, 15 * sign(s)), elbow: add(lie.pelvis.f, [0, 0, 0.9 * sign(s)]), palm: neg(u) });
    const lift = (s: Side) => legDirs(t, s, dirAt(thigh, 0.06 * sign(s)), dirAt(shin));
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, lift('R'), lift('L')));
  },
  scene({ cv }) {
    ground(cv, -14, 92);
    const { u, f } = trunk({ hip: SEAT, lean: SLOPE - 90 }).pelvis;
    const mid = madd(madd(SEAT, u, 36), f, -13);
    cv.push(-45, path('fd-pad', box(cv, mid, f, u, Z, 6.5, 92, 30)));
    post(cv, [mid[0] + 26, 0, 0], madd(madd(SEAT, u, 6), f, -17), 6);
    post(cv, [mid[0] - 30, 0, 0], madd(madd(SEAT, u, 68), f, -17), 6);
    post(cv, [mid[0] - 34, 2.5, 0], [mid[0] + 32, 2.5, 0], 5);
  },
  readouts: [curlRead, { label: 'Hip angle', value: hip }],
  steps: cues(
    ['Set up', 'Lie head-up on a bench set to about 30° and hold the top of it. Knees bent.', p => p.head, -4, -21],
    ['Curl your hips off', 'Bring your knees toward your chest and keep going until your hips leave the bench.', p => p.legs.R.knee, -13, -13],
    ['Lower slowly', 'Set your hips back down with control, with your lower back against the bench.', p => p.legs.R.toe, 14, 6],
  ),
  mistakes: [
    { id: 'knees', label: 'Only moving your knees', looks: 'Your knees come up but your hips stay on the bench.', why: 'Your hip flexors do the work. Your abs only shorten when the pelvis curls.', fix: 'Think of rolling your hips up toward your ribs.', focus: p => p.hip },
    { id: 'drop', label: 'Dropping the legs', looks: 'Your legs fall low and your lower back arches off the bench.', why: 'Your abs lose the load and your lower back takes the pull of your legs.', fix: 'Stop lowering while your lower back is still on the bench.', focus: p => p.legs.R.knee },
  ],
});

/* ---------- Toes-to-Bar ---------- */

const BAR: V3 = [0, 224, 0];
const HANG = 59.5;

/** The legs stop a little sooner and the feet flex over the bar, so it's the toes that meet it, not the ankles. */
function toesOver(P: Pose, by: number): Pose {
  let Q = P;
  for (const s of ['R', 'L'] as const) {
    const L = P.legs[s];
    const flex = (v: V3) => rot(v, Z, 45 * by);
    Q = releg(Q, s, { ankle: add(L.hip, rot(sub(L.ankle, L.hip), Z, -7 * by)), dir: flex(L.dir), up: flex(L.up) });
  }
  return Q;
}

export const toesToBar = lesson({
  id: 'toes-to-bar',
  views: [view('angle', 'Three-quarter', orbit(24, 4))],
  words: { ecc: 'Lower', pause: 'Hang', conc: 'Raise', top: 'Touch' },
  muscles: [{ m: 'lowerAbs', act: 0.9 }, { m: 'hipFlexors', act: 0.78 }, { m: 'obliques', act: 0.6 }, { m: 'lats', act: 0.4 }],
  pose(p, mode, phase: PhaseKind) {
    const q = smooth(p);
    const bent = mode === 'bent' ? smooth(p) : 0;
    // the lats pull the bar down in front, so the body tips back under it
    const back = 24 * q;
    const c = 62 * sstep(0.25, 1, q);
    const t = hungFrom({ lean: -20 * q - c, lumbar: 0.7 * c, thoracic: 0.3 * c, elev: mix(1.5, 0, q), nod: mix(2, 14, q) }, add(BAR, [-HANG * Math.sin((back * Math.PI) / 180), -HANG * Math.cos((back * Math.PI) / 180), 0]));
    const hold = (s: Side): ArmSpec => ({ hand: madd(BAR, Z, 24 * sign(s)), elbow: [-0.4, 0, sign(s)], palm: X });
    // straight legs that point at the bar when they get there
    const aim = sub(add(BAR, [6, -4, 0]), t.hipJoint.R);
    const end = (Math.atan2(aim[1], aim[0]) * 180) / Math.PI;
    const thigh = mix(-88, end + 5 * bent, q);
    const shin = thigh - mix(4, 3, q) - 78 * bent;
    const lift = (s: Side) => {
      const foot = dirAt(shin + 34);
      return legDirs(t, s, dirAt(thigh), dirAt(shin), { dir: foot, up: [-foot[1], foot[0], 0] });
    };
    const P = pose(t, arms(t, hold('R'), hold('L')), legs(t, lift('R'), lift('L')));
    if (mode !== 'swing') return P;
    return swingPose(P, BAR, Z, (phase === 'ecc' ? -15 : 17) * Math.sin(Math.PI * Math.min(1, p * 1.05)) - 9 * (1 - q));
  },
  redraw: (P, p, mode) => (mode === 'bent' ? P : toesOver(P, sstep(0.45, 1, p))),
  scene({ cv }) {
    ground(cv, 0, 70);
    rod(cv, madd(BAR, Z, -58), madd(BAR, Z, 58), 1.7);
  },
  readouts: [curlRead, { label: 'Hip angle', value: hip }],
  steps: cues(
    ['Hang tight', 'Hang from the bar with your lats engaged and your legs still.', p => p.legs.R.toe, 14, 0],
    ['Curl and reach', 'Curl your hips up and bring straight legs up until your toes touch the bar.', p => p.hip, -21, 4],
    ['Lower without swinging', 'Take your legs down slowly and stop the swing before the next rep.', p => p.head, -17, 2],
  ),
  mistakes: [
    { id: 'swing', label: 'Swinging into it', looks: 'Your body rocks back and forth under the bar.', why: 'Momentum throws your legs up, so your abs do less.', fix: 'Pause in a still hang and pull down on the bar before you lift.', focus: p => p.hip },
    { id: 'bent', label: 'Knees bending', looks: 'Your knees fold and your feet never reach the bar.', why: 'Shorter legs are lighter, so it turns into a knee raise.', fix: 'Keep your legs long. If you can’t, do hanging knee raises first.', focus: p => p.legs.R.ankle },
  ],
});

/* ---------- Weighted Decline Crunch ---------- */

const FALL = 20;
const PERCH: V3 = [6, 60, 0];

export const weightedDeclineCrunch = lesson({
  id: 'weighted-decline-crunch',
  views: [view('angle', 'Three-quarter', orbit(30, 10))],
  words: { ecc: 'Lower', conc: 'Crunch', top: 'Squeeze' },
  muscles: [{ m: 'abs', act: 0.9 }, { m: 'obliques', act: 0.45 }, { m: 'hipFlexors', act: 0.35 }],
  pose(p, mode) {
    const q = mode === 'high' ? mix(0.62, 1, smooth(p)) : smooth(p);
    const sit = mode === 'hips' ? smooth(p) : 0;
    const t = trunk({ hip: PERCH, lean: -90 - FALL + 62 * sit, lumbar: mix(3, 26, q) * (1 - sit), thoracic: mix(4, 34, q) * (1 - sit), nod: mix(6, 16, q) });
    const hold = (s: Side): ArmSpec => {
      const k = sign(s);
      return { hand: madd(madd(madd(t.waist, t.thorax.u, 17), t.thorax.f, 17), t.thorax.r, 13 * k), elbow: add(neg(t.thorax.u), madd([0, 0, 0], t.thorax.r, 0.9 * k)), palm: madd([0, 0, 0], t.thorax.r, -k) };
    };
    const hook = (s: Side) => legDirs(t, s, dirAt(34, 0.05 * sign(s)), dirAt(-62));
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, hook('R'), hook('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, -6, 96);
    const u = dirAt(180 + FALL);
    const f = dirAt(90 + FALL);
    const mid = madd(madd(PERCH, u, 36), f, -13);
    cv.push(-45, path('fd-pad', box(cv, mid, f, u, Z, 6.5, 88, 30)));
    post(cv, [mid[0] - 22, 0, 0], madd(mid, u, 22), 6);
    post(cv, [30, 0, 0], [30, 66, 0], 6);
    post(cv, [mid[0] - 28, 2.5, 0], [56, 2.5, 0], 5);
    // one roller behind the knees, one over the feet
    const k = mix3(P.legs.R.knee, P.legs.L.knee, 0.5);
    const a = mix3(P.legs.R.ankle, P.legs.L.ankle, 0.5);
    const under = madd(k, dirAt(-118), 11.5);
    roller(cv, under, 20, 5, -20);
    post(cv, [30, 62, 0], under, 4);
    const over = madd(a, dirAt(24), 9.5);
    roller(cv, over, 20, 4.6, cv.depth(over) + 14);
    post(cv, [30, 30, 0], over, 4);
    const c = madd(madd(P.waist, P.thorax.u, 17), P.thorax.f, 18);
    plate(cv, c, P.thorax.f, 14, 4.5, cv.depth(c) + 2);
  },
  readouts: [curlRead, { label: 'Hip angle', value: hip }],
  steps: cues(
    ['Shoulder blades nearly down', 'Lower slowly until your shoulder blades almost touch the bench, with the plate held on your chest.', p => p.head, -8, -19],
    ['Ribs to hips', 'Round your spine and curl your ribs toward your hips. Your lower back stays down.', p => p.arms.R.h, 9, -26],
    ['Feet hooked', 'Hook your feet and hold the plate against your chest before the first rep.', p => p.legs.R.toe, 14, 2],
  ),
  mistakes: [
    { id: 'hips', label: 'Sitting up', looks: 'Your back stays straight and you swing up from the hips.', why: 'Your hip flexors lift you, so your abs barely shorten.', fix: 'Curl your ribs toward your hips and stop when your lower back wants to lift.', focus: p => p.neck },
    { id: 'high', label: 'Staying half up', looks: 'You start the next rep well before your shoulders are down.', why: 'Your abs never lengthen, so half the rep is missing.', fix: 'Lower until your shoulder blades nearly touch, then curl again.', focus: p => p.shoulder.R },
  ],
});

/* ---------- Kneeling Oblique Cable Crunch ---------- */

export const obliqueCableCrunch = lesson({
  id: 'oblique-cable-crunch',
  views: [view('angle', 'Three-quarter', orbit(38, 6))],
  words: { ecc: 'Return', conc: 'Crunch across', top: 'Squeeze' },
  muscles: [{ m: 'obliques', act: 0.88 }, { m: 'abs', act: 0.7 }],
  pose(p, mode) {
    const q = smooth(p);
    const back = mode === 'hips' ? q : 0;
    const across = mode === 'straight' ? 0 : 1 - 0.75 * back;
    const c = mix(0, 27, q) * (1 - 0.7 * back);
    const flat = trunk({ hip: [mix(-6, -21, back), mix(52, 41, back), 0], lean: mix(8, 20, q) + 34 * back, lumbar: c, thoracic: c, nod: mix(6, 20, q) });
    const t = bendSpine(flat, -9 * q * across, 42 * q * across);
    const H = t.headF;
    const hold = (s: Side): ArmSpec => {
      const k = sign(s);
      return { hand: madd(madd(madd(t.head, H.r, 9.5 * k), H.f, 3), H.u, -6), elbow: add(madd(madd([0, 0, 0], t.thorax.f, 0.55), t.thorax.r, 0.45 * k), neg(t.thorax.u)), palm: madd([0, 0, 0], H.r, -k) };
    };
    const knees = (s: Side) => leg(t, s, { ankle: [-40, 9, sign(s) * 13], dir: [-1, 0, 0], up: Y, knee: [1, -0.5, 0] });
    return pose(t, arms(t, hold('R'), hold('L')), { R: knees('R'), L: knees('L') });
  },
  scene({ cv, pose: P }) {
    ground(cv, 4, 78);
    const pulley = column(cv, 52, 0, 205, [-6, 0, 0]);
    const clip = madd(madd(P.head, P.headF.u, 13), P.headF.f, 4);
    cableLine(cv, pulley, clip);
    rope(cv, clip, [P.arms.R.h, P.arms.L.h]);
  },
  readouts: [curlRead, { label: 'Twist', value: (P) => angleBetween(norm([P.pelvis.r[0], 0, P.pelvis.r[2]]), norm([P.thorax.r[0], 0, P.thorax.r[2]])) }],
  steps: cues(
    ['Kneel tall', 'Kneel facing a high pulley and hold the rope beside your head.', p => p.head, -8, -20],
    ['Elbow to opposite hip', 'Crunch down and across, bringing one elbow toward the other hip.', p => p.hip, -22, 2],
    ['Return, then switch', 'Come back up slowly and go to the other side. A rep is both sides.', p => p.legs.R.knee, 15, 0],
  ),
  mistakes: [
    { id: 'hips', label: 'Sitting back', looks: 'Your hips drop toward your heels to pull the weight down.', why: 'Your body weight moves the cable, and your waist barely bends.', fix: 'Freeze your hips over your knees and move only your ribs.', focus: p => p.hip },
    { id: 'straight', label: 'No twist', looks: 'You crunch straight down, with both elbows level.', why: 'That’s a normal cable crunch, so your obliques get less of the work.', fix: 'Aim one elbow at the opposite hip from the start of the rep.', focus: p => p.arms.R.e },
  ],
});

/* ---------- Cable Woodchop ---------- */

export const cableWoodchop = lesson({
  id: 'cable-woodchop',
  views: [view('front', 'Front', orbit(66, 5))],
  words: { ecc: 'Return', conc: 'Chop' },
  muscles: [{ m: 'obliques', act: 0.88 }, { m: 'abs', act: 0.5 }],
  pose(p, mode) {
    const q = smooth(p);
    const still = mode === 'arms' ? 0.12 : 1;
    const fold = mode === 'fold' ? q : 0;
    const flat = trunk({ hip: [-3 - 9 * fold, mix(89.5, 86, q), 0], turn: mix(24, -26, q) * still, lean: mix(1, 9, q) * still + 24 * fold, lumbar: 6 * q * still + 11 * fold, thoracic: 6 * q * still + 11 * fold });
    const t = bendSpine(flat, 7 * q * still, mix(20, -22, q) * still);
    const c = mix3(t.shoulder.R, t.shoulder.L, 0.5);
    // both hands on one handle, swinging in an arc from the pulley's side to the opposite hip
    const way = toward(toward(norm([0.55, 0.42, -0.72]), X, sstep(0, 0.5, q)), norm([0.5, -0.72, 0.5]), smooth(q));
    const h = madd(c, way, mode === 'arms' ? 46 : 52);
    const hold = (s: Side): ArmSpec => ({ hand: madd(h, Y, 3.4 * sign(s)), elbow: [0, -1, 0.5 * sign(s)], palm: [0, 0, -sign(s)] });
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 8, 27, 12));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 92);
    const pulley = column(cv, 14, -92, 196, [0, 0, 5]);
    const h = mix3(P.arms.R.h, P.arms.L.h, 0.5);
    const clip = madd(h, norm(sub(pulley, h)), 8);
    cableLine(cv, pulley, clip);
    handle(cv, h, Y, 8);
  },
  readouts: [{ label: 'Torso turn', value: (P) => angleBetween(norm([P.thorax.f[0], 0, P.thorax.f[2]]), X) }],
  steps: cues(
    ['Side-on, feet wide', 'Stand side-on to a high pulley with your feet wide and your arms long.', p => p.legs.R.toe, -4, 14],
    ['Down and across', 'Pull the handle to the opposite hip. Your torso and hips turn together.', p => p.hip, -28, 8],
    ['Return slowly', 'Let the cable turn you back toward the pulley. Both sides make one set.', p => p.head, -17, -6],
  ),
  mistakes: [
    { id: 'arms', label: 'Only the arms move', looks: 'Your chest keeps facing forward while your arms swing across.', why: 'Your shoulders pull the cable and your obliques hardly turn anything.', fix: 'Turn your chest with the handle, as if your arms were fixed to it.', focus: p => p.shoulder.L },
    { id: 'fold', label: 'Folding over', looks: 'Your chest drops toward the floor to get the handle down.', why: 'It turns into a bend instead of a turn.', fix: 'Stay tall and rotate. The handle only goes as low as your hip.', focus: p => p.neck },
  ],
});

/* ---------- Dumbbell Side Bend ---------- */

export const dumbbellSideBend = lesson({
  id: 'dumbbell-side-bend',
  views: [view('front', 'Front', orbit(96, 3))],
  words: { ecc: 'Lean', conc: 'Pull up' },
  muscles: [{ m: 'obliques', act: 0.88, side: 'L' }, { m: 'lowerBack', act: 0.5, side: 'L' }],
  pose(p, mode) {
    const q = smooth(p);
    const shift = mode === 'hips' ? 1 - q : 0;
    const flat = trunk({ hip: [-1, 93, -11 * shift], nod: 2 });
    const t = bendSpine(flat, mix(mode === 'hips' ? 22 : 40, -9, q));
    const behind: ArmSpec = { hand: madd(madd(madd(t.head, t.headF.r, -8), t.headF.f, -5), t.headF.u, -4), elbow: add(madd([0, 0, 0], t.thorax.r, -1), madd([0, 0, 0], t.thorax.u, 0.35)), palm: t.headF.f };
    const other = mode === 'both' ? hangArm(t, 'L', 0, 0.16) : behind;
    return pose(t, arms(t, hangArm(t, 'R', 0, 0.16), other), stance(t, 9, 13, 10));
  },
  // the second dumbbell hangs beside the hips, not in them
  redraw: (P, _p, mode) => (mode === 'both' ? apart(P, 31, { sides: ['L'], least: true }) : P),
  scene({ cv, pose: P, mode }) {
    ground(cv, 0, 70);
    dumbbell(cv, P.arms.R.h, X, { r: 8.5 });
    if (mode === 'both') dumbbell(cv, P.arms.L.h, X, { r: 8.5 });
  },
  readouts: [{ label: 'Side bend', value: (P) => angleBetween(P.pelvis.u, P.thorax.u) }],
  steps: cues(
    ['Lean toward the weight', 'Lean toward the dumbbell as far as you can. You’ll feel the stretch on the other side.', p => p.arms.R.h, -15, 4],
    ['Pull past upright', 'Pull yourself up with the opposite side and go slightly past the middle.', p => p.waist, 23, -3],
    ['One heavy dumbbell', 'Stand tall with a dumbbell in one hand only. Do both sides for one set.', p => p.legs.R.toe, -14, -2],
  ),
  mistakes: [
    { id: 'both', label: 'A dumbbell in each hand', looks: 'You hold two dumbbells and rock from side to side.', why: 'They balance each other, so neither side has much to lift.', fix: 'Hold one heavy dumbbell and finish that side before you switch.', focus: p => p.arms.L.h },
    { id: 'hips', label: 'Pushing your hips out', looks: 'Your hips slide sideways and your waist bends less.', why: 'The weight drops without your obliques stretching or lifting it.', fix: 'Keep your hips over your feet and bend only at the waist.', focus: p => p.hip },
  ],
});
