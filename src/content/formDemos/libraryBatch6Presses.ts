import { arms, legs, stance, SIDES, sign, trunk, pose, handOnHip, footAngles, inFrame, type Trunk } from '@/lib/formDemo/body';
import { disc, path } from '@/lib/formDemo/draw';
import { benchPad, cableLine, column, dumbbell, handle, post, rod } from '@/lib/formDemo/kit';
import { add, dist, solve, madd, mix, neg, norm, sub, onCircle, type V3 } from '@/lib/formDemo/math';
import { legDirs, dirAt } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { movement, middle, hand, shoulder, both } from './libraryMotion';

function split(t: Trunk) {
  return legs(t, { foot: [40, 0, 15] }, { foot: [-10, 3, -15], ...footAngles('L', 27) });
}

export const lowInclineDumbbellPress = movement({
  id: 'low-incline-dumbbell-press', camera: [30], work: ['upperChest', 'triceps', 'frontDelt'],
  action: 'Press',
  steps: [
    'Plant both feet and lower the bells beside your upper chest.',
    'Stack wrists over elbows and press up and slightly in.',
    'Follow the same path back to a comfortable stretch.',
  ],
  fault: [hand, 'Shallow return', 'The bells turn around high.', 'The chest misses the stretched position.', 'Bring the handles back beside the upper chest.'],
  second: ['forward', hand, 'Drifting toward feet', 'The bells finish over the stomach.', 'The wrists finish ahead of the shoulders.', 'Press up and in over the upper chest.'],
  pose(p, mode) {
    const q = mode === 'fault' ? 0.45 + 0.55 * p : p;
    const t = trunk({ hip: [0, 54, 0], lean: -75 });
    return both(t, s => ({
      hand: add(t.shoulder[s], [mix(12, mode === 'forward' ? 24 : 0, q), mix(17, mode === 'forward' ? 56 : 61, q), sign(s) * mix(26, -2, q)]),
      elbow: [0.45, -1, sign(s)], palm: X,
    }), stance(t, 65, 25));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 95);
    benchPad(cv, [-26, 50, 0], dirAt(-15), dirAt(75), 110);
    post(cv, [-54, 0, 0], [-54, 53, 0]);
    post(cv, [12, 0, 0], [12, 36, 0]);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 12 });
  },
});

export const cableChestPress = movement({
  id: 'cable-chest-press', camera: [26], work: ['chest', 'frontDelt', 'triceps'],
  action: 'Press', returnWord: 'Return',
  steps: [
    'Take a split stance just ahead of the chest-high pulleys.',
    'Press forward and together with your ribs stacked over your hips.',
    'Open slowly until your hands pass the sides of your chest.',
  ],
  fault: [shoulder, 'Diving forward', 'The chest follows the handles.', 'Body weight starts the press.', 'Keep the sternum over the belt.'],
  second: ['wide', hand, 'Wide finish', 'The hands stay apart at the end.', 'The chest misses the inward sweep.', 'Bring the handles toward each other as you press.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 86, 0], lean: mode === 'fault' ? 2 + 22 * p : 2 });
    return both(t, s => ({
      hand: inFrame(t.shoulder[s], t.thorax, mix(6, 60, p), -5, sign(s) * mix(19, mode === 'wide' ? 12 : -11, p)),
      elbow: [-1, -0.65, sign(s)],
    }), split(t));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      cableLine(cv, column(cv, -54, 81 * sign(s), 133, X, 165), h);
      handle(cv, h, Y);
    }
  },
});

export const landminePress = movement({
  id: 'landmine-press', camera: [19], work: ['frontDelt', 'upperChest', 'triceps'],
  action: 'Press',
  side: 'R',
  steps: [
    'Kneel on your right knee with the sleeve at your right shoulder.',
    'Press up and forward along the arc and reach at the top.',
    'Bring the sleeve back to the shoulder. Switch sides after the set.',
  ],
  fault: [shoulder, 'Leaning back', 'The head moves behind the hips.', 'The torso tips away from the bar.', 'Stay tall over the kneeling leg.'],
  second: ['short', hand, 'Bent-arm finish', 'The sleeve stops before the elbow straightens.', 'The shoulder never reaches forward at the top.', 'Follow the arc to a long arm with the ribs down.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 51, 0], lean: mode === 'fault' ? 3 - 16 * p : 3, protract: { R: 4 * p } });
    const arc = (a: number) => onCircle([182, 4, 19], neg(X), Y, 192, a);
    const end = solve(a => dist(t.shoulder.R, arc(a)) - 61.8, 30, 55);
    const grip = arc(mix(30, end, mode === 'short' ? 0.63 * p : p));
    return pose(t, arms(t, { hand: grip, elbow: [-0.5, -1, 0.35] }, handOnHip(t, 'L')),
      legs(t, legDirs(t, 'R', dirAt(-86), neg(X), { dir: neg(X), up: neg(Y) }), { foot: [59, 0, -14] }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 62, 131);
    const pivot: V3 = [182, 4, 19];
    const axis = norm(sub(pivot, hand(P)));
    rod(cv, pivot, hand(P), 2);
    post(cv, [174, 2, 19], [190, 2, 19]);
    cv.push(-20, path('fd-plate', disc(cv, madd(hand(P), axis, 21), axis, 14, 5)));
  },
});

export const pallofPress = movement({
  id: 'pallof-press', camera: [52], work: ['obliques', 'abs'],
  action: 'Press', returnWord: 'Return',
  tempo: [['ecc', 3], ['pause', 1], ['conc', 1], ['top', 2]],
  steps: [
    'Stand side-on and cup the handle at your breastbone.',
    'Reach straight ahead and resist the sideways pull for two seconds.',
    'Bring the grip to your chest. Turn around for the other side.',
  ],
  fault: [hand, 'Turning toward the cable', 'The hands drift toward the stack.', 'The trunk gives in to the pull.', 'Keep the handle in line with your sternum.'],
  second: ['short', hand, 'Half press', 'The grip stays close to the chest.', 'Short arms reduce the turning pull of the cable.', 'Reach to full length and hold for two seconds.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 91, 0], turn: mode === 'fault' ? 34 * p : 0 });
    return both(t, s => ({
      hand: inFrame(t.neck, t.thorax, 18 + (mode === 'short' ? 22 : 44) * p, -11, 3 * sign(s)),
      elbow: [-0.25, -1, 0.55 * sign(s)],
    }), stance(t, 14, 23));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    // the handle stands upright, square to the cable, in both fists
    handle(cv, middle(P), Y);
    cableLine(cv, column(cv, 35, -104, 134, Z, 162), middle(P));
  },
});
