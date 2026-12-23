import { arms, legs, stance, SIDES, sign, trunk, pose, handOnHip, footAngles, inFrame } from '@/lib/formDemo/body';
import { disc, path, type Canvas } from '@/lib/formDemo/draw';
import { benchPad, cableLine, column, handle, post, rod } from '@/lib/formDemo/kit';
import { angleBetween, madd, mix, neg, norm, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { movement, middle, hand, joint, head, hips, both } from './libraryMotion';

function seat(cv: Canvas, y = 44) {
  ground(cv, 30, 82);
  benchPad(cv, [6, y, 0], X, Y, 37);
  post(cv, [4, 0, 0], [4, y - 5, 0]);
}

export const singleArmPulldown = movement({
  id: 'single-arm-pulldown', camera: [39], work: ['lats', 'biceps'],
  action: 'Pull', returnWord: 'Reach',
  side: 'R',
  steps: [
    'Sit beside the high pulley and let the working side lengthen.',
    'Draw your elbow down toward your hip just ahead of your ribs.',
    'Reach overhead slowly. Finish the set on each side.',
  ],
  fault: [head, 'Rocking back', 'The shoulders swing behind the seat.', 'The pull becomes a row.', 'Keep the ribs over your hips.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 54, 0], lean: mode === 'fault' ? -32 * p : 0, elev: { R: 5 - 7 * p } });
    return pose(t, arms(t, armDirs(t, 'R', dirAt(74 - 157 * p, 0.3), dirAt(68 - 16 * p)), handOnHip(t, 'L')), stance(t, 58, 18));
  },
  scene({ cv, pose: P }) {
    seat(cv);
    cableLine(cv, column(cv, 59, 37, 203, neg(X)), hand(P));
    handle(cv, hand(P), X);
  },
});

export const meadowsRow = movement({
  id: 'meadows-row', camera: [14], work: ['midBack', 'lats', 'rearDelt'],
  action: 'Row',
  side: 'R',
  steps: [
    'Stand side-on to the bar. Hinge and grip the sleeve overhand.',
    'Row up and back with the other hand braced on the front thigh.',
    'Let your shoulder reach down. Change sides after the set.',
  ],
  fault: [head, 'Standing up', 'The head rises through the pull.', 'The hips lift the load.', 'Hold the hinge throughout the row.'],
  pose(p, mode) {
    const t = trunk({ hip: [-17, 79, 0], lean: 73 - (mode === 'fault' ? 17 * p : 0), protract: { R: 5 - 8 * p } });
    const y = 40 + 47 * p;
    const x = 34 - 18 * p;
    const z = Math.sqrt(190 ** 2 - (y - 4) ** 2 - (x - 34) ** 2) - 150;
    return pose(t, arms(t, { hand: [x, y, z], elbow: [-1, 1, 0.45], palm: neg(Y) },
      { hand: [20, 53, -20], elbow: [-1, 0, -1] }), legs(t, { foot: [1, 0, 19] }, { foot: [34, 0, -20] }));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    const pivot: V3 = [34, 4, -150];
    const axis = norm(sub(pivot, hand(P)));
    rod(cv, pivot, madd(hand(P), axis, -7), 2);
    post(cv, [25, 2, -150], [43, 2, -150]);
    cv.push(-40, path('fd-plate', disc(cv, madd(hand(P), axis, 17), axis, 14, 6)));
  },
});

export const singleArmCableRow = movement({
  id: 'single-arm-cable-row', camera: [28], work: ['lats', 'midBack', 'biceps'],
  action: 'Row', returnWord: 'Reach',
  side: 'R',
  steps: [
    'Face the cable in a split stance and reach forward with one hand.',
    'Pull the elbow toward your hip while keeping the chest square.',
    'Let the shoulder reach without twisting. Repeat on the left.',
  ],
  fault: [head, 'Rocking', 'The chest tilts back as the elbow comes in.', 'Momentum finishes the row.', 'Keep your weight centered between both feet.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 86, 0], lean: mode === 'fault' ? -24 * p : 2, protract: { R: 5 - 8 * p } });
    return pose(t, arms(t, armDirs(t, 'R', dirAt(-8 - 113 * p, 0.16), dirAt(6 - 10 * p)), handOnHip(t, 'L')),
      legs(t, { foot: [-9, 3, 15], ...footAngles('R', 26) }, { foot: [41, 0, -15] }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 26, 85);
    handle(cv, hand(P), Y);
    cableLine(cv, column(cv, 107, 25, 132, neg(X), 158), hand(P));
  },
});

export const wideGripCableRow = movement({
  id: 'wide-grip-cable-row', camera: [47], work: ['midBack', 'rearDelt', 'lats'],
  action: 'Row', returnWord: 'Reach',
  steps: [
    'Take the long bar wider than your shoulders and reach forward.',
    'Pull to your upper abdomen with elbows wide and squeeze the shoulder blades.',
    'Let the arms lengthen while keeping the torso tall.',
  ],
  fault: [head, 'Leaning back', 'The chest tips away from the pulley.', 'Torso swing shortens the row.', 'Stay over the seat as the bar approaches.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 31, 0], lean: mode === 'fault' ? -26 * p : 0, protract: 5 - 9 * p });
    return both(t, s => ({
      hand: inFrame(t.shoulder[s], t.thorax, 55 - 39 * p, -10 - 8 * p, 23 * sign(s)),
      elbow: [-0.6, -0.36, sign(s)], palm: neg(Y),
    }), stance(t, 92, 16));
  },
  scene({ cv, pose: P }) {
    seat(cv, 21);
    handle(cv, middle(P), Z, 51);
    cableLine(cv, column(cv, 108, 0, 43, neg(X), 91), middle(P));
  },
});

export const machinePullover = movement({
  id: 'machine-pullover', camera: [18], work: ['lats', 'tricepsLong'],
  action: 'Sweep', returnWord: 'Return',
  points: [joint, head, hips], read: ['Arm lift', p => angleBetween(sub(joint(p), p.shoulder.R), neg(Y))],
  steps: [
    'Line your shoulders up with the pivot and rest your elbows on the pads.',
    'Sweep the pads down to your sides while keeping the elbows bent.',
    'Follow the arc back overhead until your sides lengthen.',
  ],
  fault: [joint, 'Short return', 'The elbows stop in front of the face.', 'The lats miss the overhead stretch.', 'Let the pads travel back above the head.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 54, 0] });
    const a = mix(mode === 'fault' ? 25 : 94, -79, p);
    return both(t, s => armDirs(t, s, dirAt(a, 0.28 * sign(s)), dirAt(a + 81, -0.15 * sign(s))), stance(t, 59, 17));
  },
  scene({ cv, pose: P }) {
    seat(cv);
    benchPad(cv, [-12, 79, 0], Y, X, 57);
    for (const s of SIDES) {
      const z = 37 * sign(s);
      const pivot: V3 = [-1, 103, z];
      const e = P.arms[s].e;
      post(cv, [-17, 1, z], pivot, 4, 'fd-eq2', -65);
      rod(cv, pivot, [e[0], e[1], z], 2, -60);
      rod(cv, e, [e[0], e[1], z], 5);
    }
  },
});
