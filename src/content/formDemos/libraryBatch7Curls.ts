import { arms, handOnHip, pose, SIDES, sign, stance, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { barbell, cableLine, column, dumbbell, handle, rope } from '@/lib/formDemo/kit';
import { add, clamp, cross, madd, mix, mul, neg, norm, rot, smooth, sub } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { both, center, hand, joint, lift, shoulder } from './libraryBatch7Guide';

export const ropeHammerCurl = lift({
  id: 'rope-hammer-curl', angle: 41, words: { ecc: 'Lower', conc: 'Curl' },
  muscles: [{ m: 'brachialis', act: 0.9 }, { m: 'biceps', act: 0.75 }, { m: 'brachioradialis', act: 0.8 }],
  instructions: [
    'Face the low pulley and hold the rope with palms facing each other.',
    'Keep the elbows by the ribs and spread the rope ends a little at the top.',
    'Lower slowly until both arms are long and the ends come back in.',
  ],
  mistakes: [
    ['drift', joint, 'Elbows forward', 'The elbows swing in front.', 'The shoulders carry the rope up.', 'Keep the upper arms at your sides.'],
    ['short', hand, 'Half return', 'The hands turn back above the waist.', 'The elbows stay bent at the bottom.', 'Reach down to long arms before curling again.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0] });
    const a = -89 + (mode === 'drift' ? 30 * p : 0);
    const b = a + mix(mode === 'short' ? 58 : 8, 133, p);
    return both(t, s => armDirs(t, s, dirAt(a), dirAt(b, sign(s) * mix(-0.18, 0.09, p)), { palm: mul(Z, -sign(s)) }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 20, 74);
    const pulley = column(cv, 86, 0, 10, neg(X), 140);
    // Both rope ends remain 28 cm from the moving clip.
    const clip = madd(center(P), norm(sub(pulley, center(P))), Math.sqrt(28 ** 2 - hand(P)[2] ** 2));
    rope(cv, clip, SIDES.map(s => P.arms[s].h));
    cableLine(cv, pulley, clip);
  },
});

export const overheadCableCurl = lift({
  id: 'overhead-cable-curl', angle: 81, offsets: [[-11, -16], [-5, 18], [-8, 18]], words: { ecc: 'Open', conc: 'Curl' },
  muscles: [{ m: 'biceps', act: 0.9 }, { m: 'brachialis', act: 0.6 }],
  instructions: [
    'Stand between high pulleys with arms out at shoulder height and palms up.',
    'Curl toward your ears and squeeze with the elbows held wide.',
    'Straighten both arms slowly while keeping the shoulders level.',
  ],
  mistakes: [
    ['drop', joint, 'Dropping elbows', 'The upper arms slope down.', 'The elbows lose their fixed position.', 'Keep reaching sideways with the elbows.'],
    ['short', hand, 'Stopping wide', 'The hands never come near the ears.', 'The curl misses the squeeze.', 'Lighten the stack and finish bending the elbows.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0] });
    return both(t, s => {
      const k = sign(s);
      const a = mode === 'drop' ? -38 * p : 0;
      const b = a + 7 + (mode === 'short' ? 65 : 129) * p;
      const out = (deg: number) => rot(mul(Z, k), X, -deg * k);
      return armDirs(t, s, out(a), add(out(b), [0.1, 0, 0]), { palm: out(b + 90) });
    });
  },
  scene({ cv, pose: P }) {
    ground(cv);
    for (const s of SIDES) {
      handle(cv, P.arms[s].h, X);
      cableLine(cv, column(cv, 6, 111 * sign(s), 176, Y, 188), P.arms[s].h);
    }
  },
});

export const dragCurl = lift({
  id: 'drag-curl', angle: 27, words: { ecc: 'Slide down', conc: 'Drag up' },
  muscles: [{ m: 'biceps', act: 0.92 }, { m: 'brachialis', act: 0.6 }],
  instructions: [
    'Stand tall with an underhand grip and the bar against your thighs.',
    'Draw the elbows behind you and slide the bar up your shirt.',
    'Trace the same path down as your elbows return to your sides.',
  ],
  mistakes: [
    ['arc', hand, 'Swinging out', 'The bar leaves the torso in a wide arc.', 'The elbows stop traveling back.', 'Keep the bar brushing the shirt.'],
    ['rock', shoulder, 'Rocking back', 'The shoulders tip back to lift the bar.', 'Body swing finishes the curl.', 'Stack the shoulders over the hips.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0], lean: mode === 'rock' ? -19 * p : 0 });
    return both(t, s => ({
      hand: [mix(12, mode === 'rock' ? 2 : 14, p) + (mode === 'arc' ? 23 * Math.sin(Math.PI * p) : 0), 82 + 41 * p, sign(s) * 22],
      elbow: [-1, -1, 0.15 * sign(s)], palm: Y,
    }));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    barbell(cv, center(P), Z, { half: 64, sleeve: 44, plates: [[50, 11, 4]] });
  },
});

// Pause the elbow near each end of travel while the grip rolls through 180°.
function rotation(p: number, phase: string) {
  if (phase === 'ecc') return 180 * smooth(p / 0.12);
  if (phase === 'conc') return 180 * smooth((p - 0.86) / 0.14);
  return phase === 'top' ? 180 : 0;
}

export const zottmanCurl = lift({
  id: 'zottman-curl', angle: 44, offsets: [[29, 15], [-16, -15], [-19, 4]], words: { ecc: 'Lower palms down', conc: 'Curl palms up', top: 'Palms down' },
  muscles: [{ m: 'biceps', act: 0.85 }, { m: 'brachioradialis', act: 0.8 }, { m: 'forearmExtensors', act: 0.65 }],
  instructions: [
    'Finish the descent, then rotate both palms forward at the bottom.',
    'Curl palms up. Turn the palms down when the bells reach the top.',
    'Keep the overhand grip through the slow descent to long arms.',
  ],
  mistakes: [
    ['short', hand, 'Half descent', 'The weights reverse while the arms are bent.', 'The overhand descent ends early.', 'Lower to long arms before turning back.'],
    ['swing', joint, 'Swinging elbows', 'The elbows lift with the weights.', 'The shoulders take over at the top.', 'Hold the upper arms close and still.'],
  ],
  pose(p, mode, phase) {
    const t = trunk({ hip: [0, 93, 0] });
    const q = clamp((p - 0.12) / 0.74, 0, 1);
    const drift = mode === 'swing' ? 30 * q : 0;
    const a = mix(mode === 'short' ? -26 : -81, 49, q) + drift;
    return both(t, s => armDirs(t, s, dirAt(-89 + drift, 0.24 * sign(s)), dirAt(a),
      { palm: rot(dirAt(a + 90), dirAt(a), sign(s) * rotation(p, phase)) }));
  },
  scene({ cv, pose: P, phase, p }) {
    ground(cv);
    for (const s of SIDES) {
      const a = P.arms[s];
      const grip = rot(Z, norm(sub(a.h, a.e)), sign(s) * rotation(p, phase));
      dumbbell(cv, a.h, grip, { half: 12, r: 7 });
      // A collar on one end shows which way the bell turned.
      handle(cv, madd(a.h, grip, 15 * sign(s)), grip, 2);
    }
  },
});

export const singleArmCableCurl = lift({
  id: 'single-arm-cable-curl', angle: 31, words: { ecc: 'Lower', conc: 'Curl' },
  muscles: [{ m: 'biceps', side: 'R', act: 0.92 }, { m: 'brachialis', side: 'R', act: 0.62 }],
  instructions: [
    'Face away from the low pulley with the cable pulling from just behind your hand.',
    'Curl the handle, turning your little finger slightly up at the top.',
    'Lower until the arm is long. Match reps on the other side.',
  ],
  mistakes: [
    ['elbow', joint, 'Elbow drift', 'The elbow swings forward.', 'The shoulder carries the handle.', 'Keep the upper arm beside the ribs.'],
    ['short', hand, 'Cutting the stretch', 'The handle stops in front of the waist.', 'The biceps miss the long position.', 'Let the arm lengthen before curling again.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0] });
    const drift = mode === 'elbow' ? 33 * p : 0;
    const a = mix(mode === 'short' ? -26 : -83, 49, p) + drift;
    const palm = rot(neg(Z), dirAt(a), 101 * p);
    return pose(t, arms(t, armDirs(t, 'R', dirAt(-91 + drift, 0.16), dirAt(a), { palm }), handOnHip(t, 'L')), stance(t, 14, 15));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    handle(cv, hand(P), cross(sub(hand(P), joint(P)), P.arms.R.palm));
    cableLine(cv, column(cv, -25, 39, 9, Y, 117), hand(P));
  },
});

// Invert the eccentric clock to let the second arm complete its own rep.
function alternating(p: number, phase: string, s: Side) {
  if (phase !== 'ecc') return s === 'R' ? p : 0;
  const time = 8.35 * Math.acos(2 * p - 1) / Math.PI;
  const down = (x: number) => (1 + Math.cos(Math.PI * clamp(x / 3, 0, 1))) / 2;
  if (s === 'R') return down(time);
  return time < 5 ? smooth(time - 4) : down(time - 5.35);
}
const activeHand = (p: Pose) => p.arms.R.h[1] >= p.arms.L.h[1] ? hand(p) : p.arms.L.h;

export const crossBodyHammerCurl = lift({
  id: 'cross-body-hammer-curl', angle: 74, offsets: [[18, 16], [-16, -15], [-23, -1]], words: { ecc: 'Alternate', conc: 'Curl across' },
  tempo: [['ecc', 8.35], ['pause', 1], ['conc', 1], ['top', 0.35]],
  muscles: [{ m: 'brachialis', act: 0.9 }, { m: 'brachioradialis', act: 0.77 }, { m: 'biceps', act: 0.66 }],
  instructions: [
    'Stand with one bell at each side and palms facing in.',
    'Curl one bell up and across toward the opposite shoulder.',
    'Lower fully before curling the other side. Both arms make a rep.',
  ],
  mistakes: [
    ['straight', activeHand, 'Straight ahead', 'The bell stays outside the chest.', 'The forearm misses the diagonal path.', 'Aim across toward the opposite collarbone.'],
    ['half', activeHand, 'Stopping low', 'The weight stops near the waist.', 'The elbow never finishes bending.', 'Bring the bell up toward the opposite shoulder.'],
  ],
  pose(p, mode, phase) {
    const t = trunk({ hip: [0, 93, 0] });
    return both(t, s => {
      const q = alternating(p, phase, s) * (mode === 'half' ? 0.54 : 1);
      const k = sign(s);
      const across = mode === 'straight' ? 0 : q;
      return armDirs(t, s, dirAt(-88 + 46 * q, k * (0.27 - 0.57 * across)),
        rot(dirAt(-75 + 105 * q), Y, 92 * k * across), { palm: rot(mul(Z, -k), Y, 92 * k * across) });
    });
  },
  scene({ cv, pose: P }) {
    ground(cv);
    for (const s of SIDES) {
      const a = P.arms[s];
      dumbbell(cv, a.h, cross(sub(a.h, a.e), a.palm), { half: 10, r: 6 });
    }
  },
});
