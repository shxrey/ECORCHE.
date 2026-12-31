import { BODY, handOnHip, SIDES, sign, stance, trunk } from '@/lib/formDemo/body';
import { benchPad, cableLine, column, dumbbell, handle, post, rod } from '@/lib/formDemo/kit';
import { angleAt, madd, mix, neg, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { both, center, hand, joint, lift } from './libraryBatch7Guide';
import { swingArm } from './redraw';

type Station = 'machine-preacher-curl' | 'dumbbell-preacher-curl' | 'cable-preacher-curl' | 'machine-triceps-extension';

function supported(id: Station) {
  const single = id === 'dumbbell-preacher-curl';
  const cable = id === 'cable-preacher-curl';
  const extend = id === 'machine-triceps-extension';
  const t = trunk({ hip: [0, 54, 0], lean: 12 });
  // Keep the pad and machine axle fixed even when the elbow lifts off.
  const e = madd(t.shoulder.R, dirAt(-45), BODY.upperArm);
  const edge = madd([e[0], e[1], 0], dirAt(45), -5);
  return lift({
    id, angle: extend ? -26 : 32,
    offsets: extend ? [[21, 10], [14, -13], [-20, 7]] : [[22, 12], [-16, -15], [-2, 20]],
    words: extend ? { ecc: 'Return', conc: 'Extend' } : { ecc: 'Lower', conc: 'Curl' },
    muscles: extend ? [{ m: 'triceps', act: 0.92 }] : [
      { m: 'biceps', act: 0.92, side: single ? 'R' : undefined },
      { m: 'brachialis', act: 0.65, side: single ? 'R' : undefined },
    ],
    instructions: extend ? [
      'Set the seat so your elbows line up with the pivot and upper arms rest on the pad.',
      'Press the handles down to long arms and squeeze the triceps.',
      'Let both handles rise slowly until the elbows are well bent.',
    ] : [
      single ? 'Brace one upper arm on the pad with your palm up.' :
        cable ? 'Set the pad facing a low pulley and grip the straight bar palms up.' :
          'Set the seat with armpits snug to the pad and elbows level with the pivot.',
      single ? 'Curl the bell to just short of vertical without lifting your elbow.' :
        'Curl up while the backs of your arms stay against the pad.',
      'Lower under control to nearly straight arms.' + (single ? ' Work both sides for one set.' : ''),
    ],
    mistakes: [
      extend
        ? ['short', hand, 'Bent finish', 'The handles stop high.', 'The elbows stay bent through the squeeze.', 'Press down until both arms are straight.']
        : ['short', hand, 'Cutting the descent', 'The hands turn up too early.', 'The curl skips the long position.', 'Lower until the elbows are nearly straight.'],
      single || cable
        ? ['lift', joint, 'Elbow lifts', 'The elbow peels off the pad.', 'The shoulder helps finish the curl.', 'Keep the back of the upper arm heavy on the pad.']
        : extend
          ? ['partial', hand, 'Shallow return', 'The handles barely rise.', 'The triceps miss the stretch.', 'Let the elbows bend fully before pressing.']
          : ['partial', hand, 'Stalling halfway', 'The handles stop near horizontal.', 'The biceps never finish the curl.', 'Use a lighter load and bring the grips up toward you.'],
    ],
    pose(p, mode) {
      const a = mix(mode === 'short' ? 10 : extend ? -42 : -37, mode === 'partial' ? 22 : 78, extend ? 1 - p : p);
      const upper = -45 + (mode === 'lift' ? 28 * p : 0);
      return both(t, s => single && s === 'L' ? handOnHip(t, s) :
        armDirs(t, s, dirAt(upper), dirAt(a), { palm: dirAt(a + (extend ? -90 : 90)), crease: dirAt(45) }),
      stance(t, 53, 29, 22));
    },
    scene({ cv, pose: P }) {
      ground(cv, 20, 75);
      benchPad(cv, [0, 44, 0], X, Y, 34);
      post(cv, [0, 0, 0], [0, 39, 0]);
      benchPad(cv, madd(edge, dirAt(135), 10), dirAt(-45), dirAt(45), 36, 50);
      post(cv, [edge[0], 0, 0], edge);
      if (single) {
        dumbbell(cv, hand(P), Z, { half: 12, r: 7 });
      } else if (cable) {
        handle(cv, center(P), Z, 28);
        cableLine(cv, column(cv, 89, 0, 7, neg(X), 103), center(P));
      } else {
        for (const s of SIDES) {
          const z = 29 * sign(s);
          const pivot: V3 = [e[0], e[1], z];
          const h = P.arms[s].h;
          post(cv, [e[0], 0, z], pivot, 4, 'fd-eq2', -50);
          rod(cv, pivot, [h[0], h[1], z], 2);
          handle(cv, h, Z, 12);
        }
      }
    },
  });
}

export const machinePreacherCurl = supported('machine-preacher-curl');
export const dumbbellPreacherCurl = supported('dumbbell-preacher-curl');
export const cablePreacherCurl = supported('cable-preacher-curl');
export const machineTricepsExtension = supported('machine-triceps-extension');

export const dumbbellWristExtension = lift({
  id: 'dumbbell-wrist-extension', angle: 27, offsets: [[24, 12], [-17, -10], [-18, -5]], words: { ecc: 'Lower', conc: 'Extend' },
  muscles: [{ m: 'forearmExtensors', act: 0.95 }],
  instructions: [
    'Rest your forearms on a bench, palms down and wrists just clear of the edge. Use light bells.',
    'Lift the backs of the hands as high as you can with forearms still.',
    'Lower both hands toward the floor under control.',
  ],
  mistakes: [
    ['lift', P => P.arms.R.w, 'Lifting the forearms', 'The wrists rise off the bench.', 'Elbow movement lifts the bells.', 'Keep the forearms flat as the hands rise.'],
    ['short', hand, 'Stopping level', 'The bells stop in line with the forearms.', 'The wrists miss the lower half of the rep.', 'Let the hands dip below the bench edge.'],
  ],
  readouts: [{ label: 'Wrist angle', value: P => angleAt(joint(P), P.arms.R.w, hand(P)) }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 54, 0], lean: 43, nod: -15 });
    return both(t, s => {
      const elbow = madd(t.shoulder[s], dirAt(-89), BODY.upperArm);
      const a = mode === 'lift' ? 32 * p : 0;
      const wrist = madd(elbow, dirAt(a), BODY.forearm);
      const handDir = dirAt(a + mix(mode === 'short' ? 0 : -47, 48, p));
      return { hand: madd(wrist, handDir, BODY.forearmGrip - BODY.forearm), elbow: neg(X), palm: neg(Y), handDir };
    }, stance(t, 52, 33, 19));
  },
  redraw: (P) => swingArm(swingArm(P, 'R', X, 10), 'L', X, -10),
  scene({ cv, pose: P }) {
    ground(cv, 20);
    benchPad(cv, [0, 44, 0], X, Y, 32);
    post(cv, [0, 0, 0], [0, 39, 0]);
    // the forearms' own pad stands between the knees
    benchPad(cv, [41, 56, 0], X, Y, 28, 29);
    post(cv, [41, 0, 0], [41, 51, 0]);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 10, r: 5 });
  },
});
