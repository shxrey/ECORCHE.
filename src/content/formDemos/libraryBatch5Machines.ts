import { arms, BODY, legs, pose, SIDES, sign, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { ball, capsule, orbit, path } from '@/lib/formDemo/draw';
import { benchPad, handle, post, rod } from '@/lib/formDemo/kit';
import { add, angleBetween, dot, madd, mix, mul, neg, norm, rot, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt, legDirs } from './limbs';
import { ankle, cues, ground, knee, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { rearm } from './redraw';

function grips(t: Trunk) {
  const hold = (s: Side) => ({ hand: add(t.hip, [12, -4, 25 * sign(s)]), elbow: [-1, 0, 0] as V3 });
  return arms(t, hold('R'), hold('L'));
}

// Both sleds run on the same rails. Work in an orthonormal frame along the
// rail and across the footplate. Keep each ball of the foot on its contact
// line, even as the ankle turns and the heel comes away from the edge.
const rail = dirAt(35);
const across = dirAt(125);
const seat: V3 = [0, 50, 0];

/** The flat drawings tilt the single-leg plate away from the lifter, so the ankle folds no further than one goes. */
const TILT = 22;

function sledPose(calf: boolean, p: number, mode: string, tilt = 0): Pose {
  const q = mode === 'short' ? mix(0.5, 1, p) : p;
  const t = trunk({ hip: seat, lean: -48, nod: 16 });
  const reach = calf ? (mode === 'knees' ? mix(67, 84, p) : 84) : mix(42, mode === 'lock' ? 85.98 : 83, q);
  const pitch = calf ? mix(148, 94, q) : 125 - tilt;
  const dir = dirAt(pitch), up = dirAt(pitch + 90);
  const offset = madd(mul(dir, BODY.ballAhead), up, -BODY.ankleUp);
  const normal = 14 - dot(offset, across);
  const press = (s: Side) => {
    const z = calf ? 13 * sign(s) : 0;
    const distance = Math.sqrt(reach ** 2 - normal ** 2 - (z - sign(s) * BODY.hipHalf) ** 2);
    const ankle = madd(madd([0, 50, z], rail, distance), across, normal);
    return { ankle, knee: across, dir, up };
  };
  return pose(t, grips(t), legs(t, press('R'), calf ? press('L') : { foot: [51, 6, -23], knee: [1, 0, -0.5] }));
}

function sled(calf: boolean) {
  const tilt = calf ? 0 : TILT;
  // along the plate, the way the sole lies on it
  const plate = rot(across, Z, -tilt);
  return lesson({
    id: calf ? 'leg-press-calf-raise' : 'single-leg-press',
    views: [view('side', 'Side', orbit(13, 3))],
    words: { ecc: calf ? 'Stretch' : 'Lower', conc: 'Press' },
    muscles: calf ? [{ m: 'gastrocnemius', act: 0.92 }, { m: 'soleus', act: 0.69 }]
      : [{ m: 'quads', act: 0.9 }, { m: 'glutes', act: 0.72 }],
    pose: (p, mode) => sledPose(calf, p, mode),
    drawn: (p, mode) => sledPose(calf, p, mode, tilt),
    scene({ cv, pose: P }) {
      ground(cv, 20, 110);
      benchPad(cv, [-8, 42, 0], P.thorax.u, P.thorax.f, 22, 40);
      benchPad(cv, madd(madd(seat, P.thorax.f, -14), P.thorax.u, 35), P.thorax.u, P.thorax.f, 88, 38);
      post(cv, [-14, 0, 0], [-14, 43, 0], 8);
      post(cv, [-42, 2, 0], [118, 2, 0]);
      if (!calf) post(cv, [24, 3, -23], [60, 3, -23], 6);
      const foot = P.legs.R.ball;
      const contact: V3 = [foot[0], foot[1], 0];
      const center = madd(contact, plate, calf ? 18 : -6);
      benchPad(cv, center, plate, rot(plate, Z, 90), calf ? 42 : 48, 54, 5, 0);
      const carriage = madd(madd(contact, rail, 6), across, -14);
      const origin = madd(seat, across, -27);
      for (const s of SIDES) {
        const k = sign(s);
        const lower = madd(madd(origin, rail, 22), Z, k * 31);
        const upper = madd(lower, rail, 103);
        post(cv, [lower[0], 0, lower[2]], lower, 4, 'fd-eq2', -90);
        post(cv, [upper[0], 2, 0], [upper[0], 2, upper[2]], 5, 'fd-eq2', -90);
        post(cv, [lower[0], 2, 0], [lower[0], 2, lower[2]], 5, 'fd-eq2', -90);
        post(cv, [upper[0], 0, upper[2]], upper, 4, 'fd-eq2', -90);
        post(cv, lower, upper, 3, 'fd-metal', -80);
        const runner = madd(carriage, Z, 31 * k);
        const mount = madd(madd(center, Z, 25 * k), rail, 3);
        post(cv, mount, runner, 5, 'fd-eq', -55);
        post(cv, runner, madd(runner, across, -27), 5, 'fd-eq', -55);
        post(cv, madd(runner, across, -27), madd(madd(runner, across, -27), rail, -10), 6, 'fd-eq', -54);
        const grip = P.arms[s].h;
        handle(cv, grip, X);
        post(cv, madd(grip, X, -6), [-14, 34, 0], 3);
      }
      rod(cv, madd(carriage, Z, -32), madd(carriage, Z, 32), 3);
    },
    readouts: calf ? [{ label: 'Ankle angle', value: ankle }, { label: 'Knee angle', value: knee }] : [{ label: 'Knee angle', value: knee }],
    steps: calf ? cues(
      ['Set the safeties', 'Place the balls of both feet on the lower edge. Keep a slight bend in your knees.', p => p.legs.R.ball, -15, -6],
      ['Rise', 'Press through the balls of your feet and point your toes away from you.', p => p.legs.R.knee, -6, -15],
      ['Lower the heels', 'Let your toes come toward you. Pause with your heels below the edge.', p => p.legs.R.heel, 23, 3],
    ) : cues(
      ['One foot', 'Set one foot in the middle of the plate and rest the other on the frame.', p => p.legs.L.ankle, 15, 2],
      ['Press', 'Push the sled up the rails and finish with a slight bend in your working knee.', p => p.legs.R.knee, -9, -14],
      ['Control depth', 'Return until your knee is well bent while keeping your pelvis on the pad. Repeat on the other side.', p => p.hip, 0, 19],
    ),
    mistakes: [
      { id: 'short', label: 'Short return', looks: calf ? 'The heels stop high.' : 'The sled turns around early.', why: 'The loaded stretch is cut short.', fix: calf ? 'Pause with your heels below the edge.' : 'Bend the working knee while keeping your hips down.', focus: p => p.legs.R.ball },
      calf ? { id: 'knees', label: 'Pumping knees', looks: 'The knees bend with every rep.', why: 'Leg drive moves the sled.', fix: 'Hold the knee angle steady and turn at the ankles.', focus: p => p.legs.R.knee }
        : { id: 'lock', label: 'Locking out', looks: 'The leg straightens completely.', why: 'The load settles on a locked knee.', fix: 'End the press with a small bend left.', focus: p => p.legs.R.knee },
    ],
  });
}
export const singleLegPress = sled(false);
export const legPressCalfRaise = sled(true);

export const standingLegCurl = lesson({
  id: 'standing-leg-curl',
  views: [view('side', 'Side', orbit(-14, 3))],
  words: { ecc: 'Lower', conc: 'Curl' },
  muscles: [{ m: 'hamstrings', act: 0.95, side: 'R' }],
  pose(p, mode) {
    // The supporting foot stands on a riser so the curling toes clear the floor.
    const t = trunk({ hip: [0, 101, 0], lean: 16 });
    const hold = (s: Side) => armDirs(t, s, dirAt(-65), dirAt(24));
    const a = -88 - (mode === 'swing' ? 16 * p : 0);
    const b = mix(mode === 'short' ? 46 : 7, 111, p);
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, legDirs(t, 'R', dirAt(a), dirAt(a - b)), { foot: [17, 8, -15] }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 5, 78);
    const pivot = madd(P.hipJoint.R, dirAt(-88), BODY.thigh);
    const joint: V3 = [pivot[0], pivot[1], 21];
    post(cv, [36, 0, 0], [36, 127, 0], 7);
    post(cv, [-24, 2, 0], [57, 2, 0]);
    post(cv, [-14, 4, -15], [28, 4, -15], 8);
    post(cv, [4, 2, 0], [4, 2, -15], 4);
    post(cv, [36, 124, 0], [17, 124, 0], 5);
    benchPad(cv, [15, 123, 0], Y, neg(X), 28, 22);
    for (const s of SIDES) {
      post(cv, [36, 127, 0], P.arms[s].h, 3);
      handle(cv, P.arms[s].h, Y);
    }
    post(cv, [36, joint[1], 0], joint, 4);
    const shin = P.legs.R;
    // The roller can slide along the calf if the knee strays. Intersect its
    // contact line with the fixed-radius circle about the machine's axle.
    const axis = norm(sub(shin.ankle, shin.knee));
    const from = madd(shin.knee, shin.dir, -8);
    const delta = sub(pivot, from);
    const along = dot(delta, axis);
    const radius = Math.hypot(BODY.shin * 0.82, 8);
    const pad = madd(from, axis, along + Math.sqrt(radius ** 2 - dot(delta, delta) + along ** 2));
    const end: V3 = [pad[0], pad[1], 21];
    rod(cv, joint, end, 2);
    cv.push(24, path('fd-eq', ball(cv, joint, 3.8)));
    cv.push(10, path('fd-pad', capsule(cv, madd(pad, Z, -8), 4.5, end, 4.5)));
  },
  readouts: [{ label: 'Knee angle', value: knee }],
  steps: cues(
    ['Line up', 'Align your working knee to the pivot with the roller just above the heel.', p => p.legs.R.ankle, -18, 0],
    ['Curl', 'Pull the heel up toward your glute. Keep the working thigh still.', p => p.legs.R.knee, 19, -13],
    ['Return', 'Lower the roller slowly to a long leg. Train both legs for one set.', p => p.hip, -15, -8],
  ),
  mistakes: [
    { id: 'swing', label: 'Thigh swings', looks: 'The working knee moves back.', why: 'The hip drives the roller.', fix: 'Keep your knee beside the machine pivot.', focus: p => p.legs.R.knee },
    { id: 'short', label: 'Bent start', looks: 'The knee stays bent on the return.', why: 'The hamstrings never lengthen fully.', fix: 'Let the pad travel back down.', focus: p => p.legs.R.ankle },
  ],
});

export const hipAbductionMachine = lesson({
  id: 'hip-abduction-machine',
  views: [view('front', 'Front', orbit(90, 23))],
  words: { ecc: 'Close', conc: 'Open', top: 'Hold' },
  muscles: [{ m: 'glutes', act: 0.9 }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 61, 0], lean: mode === 'rock' ? 10 - 31 * p : 10 });
    const angle = mix(3, mode === 'short' ? 19 : 43, p) * Math.PI / 180;
    const legOf = (s: Side) => {
      const dir: V3 = [Math.cos(angle), 0, sign(s) * Math.sin(angle)];
      return legDirs(t, s, dir, neg(Y), { dir, up: Y });
    };
    return pose(t, grips(t), legs(t, legOf('R'), legOf('L')));
  },
  // the hands hold on beside the seat, behind where the thighs open to
  redraw(P) {
    const hold = (Q: Pose, s: Side) => rearm(Q, s, { hand: [0, 53, 27 * sign(s)], elbow: [-1, 0, 0.3 * sign(s)] });
    return hold(hold(P, 'R'), 'L');
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 73);
    post(cv, [0, 0, 0], [0, 49, 0], 8);
    post(cv, [0, 3, -38], [0, 3, 38], 6);
    benchPad(cv, [0, 51, 0], X, Y, 33, 43);
    for (const s of SIDES) {
      const k = sign(s);
      const L = P.legs[s];
      const pad = add(L.knee, [-k * L.dir[2] * 11, 0, k * L.dir[0] * 11]);
      const pivot = add(L.hip, [0, -22, 0]);
      post(cv, [0, 39, 0], pivot, 4);
      const joint = add(pad, [0, -22, 0]);
      post(cv, pivot, joint, 4);
      post(cv, joint, pad, 4);
      post(cv, joint, [pad[0], 8, pad[2]], 4);
      post(cv, [pad[0], 8, pad[2]], madd(L.ball, Y, -2), 4);
      cv.push(cv.depth(pad), path('fd-pad', capsule(cv, madd(pad, Y, -6), 5, madd(pad, Y, 6), 5)));
      handle(cv, P.arms[s].h, X);
      post(cv, P.arms[s].h, [0, 44, 0], 3);
    }
  },
  readouts: [{ label: 'Thigh spread', value: P => angleBetween(P.legs.R.dir, P.legs.L.dir) }],
  steps: cues(
    ['Set the pads', 'Sit evenly with a pad against the outside of each knee.', p => p.legs.R.knee, -19, 0],
    ['Open and pause', 'Drive both knees outward and pause at your widest controlled position.', p => p.legs.L.knee, 18, 0],
    ['Resist the return', 'Bring the knees together slowly without rocking your torso.', p => p.head, 18, 0],
  ),
  mistakes: [
    { id: 'rock', label: 'Rocking back', looks: 'The torso swings with the pads.', why: 'Momentum starts the movement.', fix: 'Keep the same modest forward lean.', focus: p => p.head },
    { id: 'short', label: 'Partial opening', looks: 'The knees barely separate.', why: 'The outer range goes unused.', fix: 'Open farther under control, then pause.', focus: p => p.legs.R.knee },
  ],
});
