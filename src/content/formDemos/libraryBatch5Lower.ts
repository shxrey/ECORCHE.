import { arms, footAngles, leg, pose, SIDES, sign, stance, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { CAMS, disc, guide, orbit, path } from '@/lib/formDemo/draw';
import { barbell, dumbbell, post, rod } from '@/lib/formDemo/kit';
import { madd, mix, smooth, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { cues, ground, hip, knee, lesson, view, X, Z } from './libraryBatch5Guide';

// Solve hip position from the moving bar and a nearly straight arm.
// The hex bar uses raised handles, the straight bar sits on 45 cm plates.
function pull(hex: boolean) {
  const x = hex ? 2 : 11;
  const grip = hex ? 32 : 16;
  const top = hex ? 93 : 90;
  const rest = hex ? 33 : 22.5;
  const half = hex ? 18 : 38;
  return lesson({
    id: hex ? 'trap-bar-deadlift' : 'sumo-deadlift',
    views: [view('angle', 'Three-quarter', orbit(43, hex ? 18 : 4)), view('front', 'Front', CAMS.front)],
    words: { ecc: 'Lower', conc: 'Stand', top: 'Tall' },
    muscles: [{ m: 'glutes', act: 0.9 }, { m: 'quads', act: 0.78 }, { m: 'hamstrings', act: 0.62 }],
    pose(p, mode) {
      const q = mode === 'short' ? mix(0.34, 1, p) : p;
      const lean = mix(hex ? 45 : 49, mode === 'lean' ? -14 : 0, q);
      const offset = trunk({ hip: [0, 0, 0], lean }).shoulder.R;
      const forward = mix(0, x + 1, q) + (mode === 'lean' ? 11 * q ** 4 : 0);
      const drop = Math.sqrt(61.96 ** 2 - forward ** 2 - (grip - 18) ** 2);
      const high = top + 49 - Math.sqrt(61.96 ** 2 - (x + 1) ** 2 - (grip - 18) ** 2);
      const height = mix(rest, high, q) - (mode === 'lean' ? 1.8 * q ** 4 : 0);
      const t = trunk({ hip: [x - forward - offset[0], height + drop - offset[1], 0], lean, nod: -lean * 0.3 });
      const hold = (s: Side) => ({
        hand: [x, height, sign(s) * grip] as V3, elbow: [-1, 0, 0] as V3,
        palm: (hex ? [0, 0, -sign(s)] : [-1, 0, 0]) as V3,
      });
      return pose(t, arms(t, hold('R'), hold('L')), stance(t, hex ? 14 : 11, half, hex ? 9 : 40));
    },
    scene({ cv, pose: P, view }) {
      if (view === 'front') ground(cv, 0, 95);
      const y = P.arms.R.h[1];
      if (view === 'angle') cv.push(-110, guide(cv, [x, rest, 0], [x, 90, 0]));
      if (!hex) return barbell(cv, [x, y, 0]);
      // No axle through the lifter. The sleeves end at the two ends of the hexagon.
      for (const s of SIDES) {
        const k = sign(s);
        const joint: V3 = [x, y - 10.5, 56 * k];
        const gripPoint = P.arms[s].h;
        rod(cv, madd(gripPoint, X, -12), madd(gripPoint, X, 12));
        for (const d of [-1, 1]) {
          const corner: V3 = [x + d * 31, joint[1], 25 * k];
          rod(cv, joint, corner, 2);
          if (k > 0) rod(cv, corner, [corner[0], corner[1], -25], 2);
          const end = madd(gripPoint, X, d * 12);
          rod(cv, end, [end[0], joint[1], 44 * k]);
        }
        rod(cv, joint, [x, joint[1], k * 96], 2.2);
        const plate: V3 = [x, joint[1], k * 76];
        cv.push(cv.depth(plate), path('fd-plate', disc(cv, plate, Z, 22.5, 5)));
      }
    },
    readouts: [{ label: 'Hip angle', value: hip }, { label: 'Knee angle', value: knee }],
    steps: cues(
      ['Set your stance', hex ? 'Stand inside the frame, feet under your hips. Sit down to take the high handles.' : 'Take a wide stance with toes turned out. Grip the bar inside your knees.', p => p.legs.R.ball, 3, 12],
      ['Drive the floor away', hex ? 'Push through both feet. Stand tall with the handles beside your thighs.' : 'Push your knees out over your toes as you stand. Keep the bar close.', p => p.head, 16, -5],
      ['Return to the floor', 'Fold at the hips and bend your knees together until the plates settle.', p => p.hip, -19, 0],
    ),
    mistakes: [
      { id: 'short', label: 'Stopping high', looks: 'The plates hover between reps.', why: 'The pull starts above the intended height.', fix: 'Set the plates down and reset your brace.', focus: p => p.arms.R.h },
      { id: 'lean', label: 'Leaning back', looks: hex ? 'The shoulders finish behind the hips and the knees give.' : 'The shoulders finish behind the hips.', why: 'The torso keeps moving after the hips extend.', fix: 'Finish tall with ribs over hips.', focus: p => p.head },
    ],
  });
}

export const trapBarDeadlift = pull(true);
export const sumoDeadlift = pull(false);

// Upper-back support on the Smith rails, elbow support in the Zercher.
const rack = (t: Trunk) => madd(madd(t.neck, t.thorax.f, -10), t.thorax.u, -4);
const cradle = (P: Pose): V3 => [P.arms.R.e[0] + 2, P.arms.R.e[1] + 4, 0];

function squat(smith: boolean) {
  return lesson({
    id: smith ? 'smith-machine-squat' : 'zercher-squat',
    views: [view('angle', 'Three-quarter', orbit(39, 4))],
    words: { ecc: 'Sit down', conc: 'Stand' },
    muscles: [{ m: 'quads', act: 0.91 }, { m: 'glutes', act: 0.78 }, { m: 'adductors', act: 0.4 }],
    pose(p, mode) {
      const q = mode === 'high' ? mix(0.4, 1, p) : p;
      const lean = mix(mode === 'fold' ? 47 : smith ? 18 : 23, 2, q);
      const dx = smith ? -14 - rack(trunk({ hip: [0, 0, 0], lean }))[0] : mix(-25, -2, q);
      const t = trunk({ hip: [dx, mix(43, smith ? 92 : 93, q), 0], lean, nod: -0.55 * lean });
      const hold = (s: Side) => {
        const k = sign(s);
        if (smith) return { hand: madd(rack(t), Z, 42 * k), elbow: [-0.7, -1, k * 0.35] as V3 };
        return armDirs(t, s, dirAt(-62 - lean * 0.4, 0.05 * k), dirAt(80 - lean, -0.56 * k));
      };
      return pose(t, arms(t, hold('R'), hold('L')), stance(t, smith ? 28 : 14, 21, 17));
    },
    scene({ cv, pose: P }) {
      ground(cv, 0, 86);
      const center = smith ? rack(P) : cradle(P);
      barbell(cv, center, Z, { half: 87, sleeve: 66, plates: [[73, 16, 4]] });
      if (smith) for (const k of [-1, 1]) {
        const z = 59 * k;
        post(cv, [-14, 0, z], [-14, 172, z], 3, 'fd-eq');
        post(cv, [-44, 2, z], [23, 2, z]);
        post(cv, [-14, center[1] - 5, z], [-14, center[1] + 5, z], 6, 'fd-metal');
      }
    },
    readouts: [{ label: 'Knee angle', value: knee }],
    steps: cues(
      ['Find depth', 'Sit between your knees until your thighs reach parallel. Keep both heels planted.', p => p.legs.L.knee, 16, 6],
      ['Stand tall', 'Drive through your whole foot and straighten your hips and knees together.', p => p.head, -17, -6],
      [smith ? 'Use the rails' : 'Cradle the bar', smith ? 'Rest the bar across your upper back. Step slightly forward and descend along the rails.' : 'Take the bar from hip-height pins in the crooks of your elbows. Keep it close as you sit down.', p => p.arms.R.e, smith ? -16 : 18, -4],
    ),
    mistakes: [
      { id: 'high', label: 'Half squat', looks: 'The hips turn around well above the knees.', why: 'The legs miss the bottom of the rep.', fix: 'Lower the load and sit to parallel.', focus: p => p.hip },
      { id: 'fold', label: 'Folding over', looks: 'The chest tips down at the bottom.', why: 'The hips and shoulders rise at different rates.', fix: 'Keep the chest facing ahead as the knees bend.', focus: p => p.head },
    ],
  });
}
export const smithMachineSquat = squat(true);
export const zercherSquat = squat(false);

export const walkingLunge = lesson({
  id: 'walking-lunge',
  views: [view('side', 'Side', orbit(12, 3))],
  words: { ecc: 'Step and lower', conc: 'Step through' },
  muscles: [{ m: 'quads', act: 0.86 }, { m: 'glutes', act: 0.82 }, { m: 'hamstrings', act: 0.4 }],
  pose(p, mode, phase) {
    // Camera follows the hips. Plant the lead foot before sinking, then
    // release the trailing foot as the lead leg straightens.
    const down = phase === 'ecc' || phase === 'pause';
    const swing = smooth((p - 0.54) / 0.46);
    const span = (mode === 'short' ? 54 : 86) * (1 - swing);
    const q = mode === 'high' ? mix(0.24, 1, p) : p;
    const advance = mix(0.53, down ? 0.33 : 0.77, p);
    const lift = 11 * Math.sin(swing * Math.PI);
    const t = trunk({ hip: [0, mix(48, 93, q), 0], lean: 12 - 10 * p });
    const legOf = (s: Side) => {
      const front = s === 'R';
      const x = 14 + span * ((front ? 1 : 0) - advance);
      const pitch = front ? 0 : 55 * (1 - swing);
      const y = (front === down ? lift : 0) + 6.5 * Math.sin(pitch * Math.PI / 180);
      return leg(t, s, { foot: [x, y, 13 * sign(s)], ...footAngles(s, pitch) });
    };
    const hold = (s: Side) => armDirs(t, s, dirAt(-94, 0.12 * sign(s)), dirAt(-85, 0.09 * sign(s)));
    return pose(t, arms(t, hold('R'), hold('L')), { R: legOf('R'), L: legOf('L') });
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 91);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { r: 6.5 });
  },
  readouts: [{ label: 'Lead knee', value: knee }],
  steps: cues(
    ['Long stride', 'Plant the front foot and lower the rear knee toward the floor.', p => p.legs.L.knee, -12, 14],
    ['Step through', 'Stand through the front foot and let the back leg come through for the next stride.', p => p.legs.R.toe, 13, -2],
    ['Stay balanced', 'Keep a little width between your feet and let the weights hang at your sides.', p => p.shoulder.R, -15, -8],
  ),
  mistakes: [
    { id: 'short', label: 'Crowded stride', looks: 'The feet stay close together.', why: 'The back leg crowds the lead knee.', fix: 'Reach farther forward before you descend.', focus: p => p.legs.R.ankle },
    { id: 'high', label: 'Shallow step', looks: 'The back knee stays high.', why: 'The descent ends before the hips sink between the feet.', fix: 'Lower the back knee toward the floor.', focus: p => p.legs.L.knee },
  ],
});
