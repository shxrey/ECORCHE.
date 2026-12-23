import { arms, legs, pose, SIDES, sign, stance, trunk, type Side } from '@/lib/formDemo/body';
import { ball, capsule, guide, orbit, path } from '@/lib/formDemo/draw';
import { benchPad, post, rod } from '@/lib/formDemo/kit';
import { add, angleBetween, madd, mix, neg, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt, legDirs } from './limbs';
import { cues, ground, hip, lesson, view, X, Y, Z } from './libraryBatch5Guide';

export const machineCrunch = lesson({
  id: 'machine-crunch',
  views: [view('side', 'Side', orbit(14, 3))],
  words: { ecc: 'Uncurl', conc: 'Crunch', top: 'Hold' },
  muscles: [{ m: 'abs', act: 0.94 }, { m: 'obliques', act: 0.42 }],
  pose(p, mode) {
    // The backrest and pelvis stay fixed. The rib pad and handles revolve
    // about the base of the lumbar spine, with one constant lever length.
    const flex = mix(-9, mode === 'short' ? 16 : 46, p);
    const t = trunk({ hip: [0, 54, 0], lumbar: flex, nod: (mode === 'chin' ? 55 : 9) * p });
    const hold = (s: Side) => armDirs(t, s, dirAt(-33 - flex), dirAt(114 - flex));
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 56, 17));
  },
  scene({ cv, pose: P }) {
    ground(cv, 6, 79);
    benchPad(cv, [3, 44, 0], X, Y, 50, 38);
    benchPad(cv, [-16, 64, 0], Y, X, 37, 30);
    post(cv, [-25, 3, 0], [35, 3, 0], 6);
    post(cv, [-14, 3, 0], [-14, 42, 0], 8);
    const pivot = madd(P.base, Z, 27);
    post(cv, [-14, 3, 27], pivot, 5, 'fd-eq', 24);
    post(cv, [-14, 3, 0], [-14, 3, 27], 6);
    const pad = madd(madd(P.neck, P.thorax.u, -14), P.thorax.f, 16);
    const hub = madd(pad, Z, 27);
    rod(cv, pivot, hub, 1.8, 30);
    cv.push(32, path('fd-eq', ball(cv, pivot, 4)));
    cv.push(31, path('fd-pad', capsule(cv, hub, 5, madd(pad, Z, -19), 5)));
    for (const s of SIDES) {
      const end = madd(pad, Z, 18 * sign(s));
      rod(cv, end, P.arms[s].h, 1.5);
    }
  },
  readouts: [{ label: 'Trunk curl', value: P => angleBetween(P.thorax.u, Y) }],
  steps: cues(
    ['Set the seat', 'Line up the pad with your upper chest and hold the handles lightly.', p => p.shoulder.R, -16, 0],
    ['Curl the ribs', 'Bring your ribs toward your pelvis. Pause with your hips heavy on the seat.', p => p.head, 14, -9],
    ['Uncurl', 'Let the lever return slowly until you feel your abs lengthen.', p => p.legs.R.knee, 14, 6],
  ),
  mistakes: [
    { id: 'short', label: 'Partial curl', looks: 'The pad barely moves down.', why: 'The ribs stay far from the pelvis.', fix: 'Curl through the torso and pause at the bottom.', focus: p => p.shoulder.R },
    { id: 'chin', label: 'Chin tucked hard', looks: 'The head folds onto the chest.', why: 'Neck movement adds no travel to the pad.', fix: 'Keep a small gap between chin and chest.', focus: p => p.head },
  ],
});

export const lyingLegRaise = lesson({
  id: 'lying-leg-raise',
  views: [view('side', 'Side', orbit(7, 3))],
  words: { ecc: 'Lower', conc: 'Raise' },
  muscles: [{ m: 'lowerAbs', act: 0.89 }, { m: 'abs', act: 0.67 }, { m: 'hipFlexors', act: 0.78 }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 11, 0], lean: -90, nod: 4 });
    const hold = (s: Side) => ({ hand: [1, 4, 8 * sign(s)] as V3, elbow: [0, -0.12, sign(s)] as V3, palm: neg(Y) });
    const a = mix(mode === 'high' ? 39 : 5, 90, p);
    const bend = mode === 'bent' ? 55 : 5;
    const lift = (s: Side) => legDirs(t, s, dirAt(a + bend / 2), dirAt(a - bend / 2));
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, lift('R'), lift('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, 4, 98);
    cv.push(-100, guide(cv, P.hip, add(P.hip, [0, 92, 0])));
  },
  readouts: [{ label: 'Hip angle', value: hip }, { label: 'Leg height', value: P => angleBetween(sub(P.legs.R.ankle, P.hipJoint.R), X) }],
  steps: cues(
    ['Brace', 'Lie flat with your hands under your hips and your lower back against the floor.', p => p.hip, -7, 18],
    ['Lift together', 'Keep the legs long as you bring both feet above your hips.', p => p.legs.R.ankle, 14, -9],
    ['Hover', 'Lower slowly and stop just above the floor while keeping your back down.', p => p.legs.R.knee, -15, -15],
  ),
  mistakes: [
    { id: 'bent', label: 'Knees fold', looks: 'The heels tuck toward the hips.', why: 'Shortening the lever changes this straight-leg raise.', fix: 'Hold the same small knee bend throughout.', focus: p => p.legs.R.knee },
    { id: 'high', label: 'Early return', looks: 'The legs stop far above the floor.', why: 'The lower part of the arc is missing.', fix: 'Lower only as far as you can keep your back down.', focus: p => p.legs.R.ankle },
  ],
});
