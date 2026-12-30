import { Group, SphereGeometry, type Material } from 'three';
import { leg as legTo, sign, type Pose, type Side } from '../../body';
import { madd, mix3, norm, rot, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { atHip, both, hands, hip, hipTag, knee, kneeTag } from './parts';

/** The kettlebell swing: one bell, both hands on its handle. */

const SIDE = { yaw: 8, pitch: 5 };

/** the handle to the middle of the bell, the bell's radius, and half the straight part of the handle */
const [DROP, R, HALF] = [15, 9.4, 7];

/** The bell hanging down its own y from the middle of its handle, which lies along z. */
function kettlebell(kit: Kit, ghost?: Material): Group {
  const g = new Group();
  const [steel, iron] = [ghost ?? kit.steel, ghost ?? kit.iron];
  kit.rod([0, 0, -HALF], [0, 0, HALF], 1.65, steel, g, 24);
  for (const k of [-1, 1]) {
    // the horns: round the corner, and down into the bell
    const horn: V3[] = [
      [0, 0, k * HALF],
      [0, -0.7, k * (HALF + 1.7)],
      [0, -2.4, k * (HALF + 2.4)],
      [0, -8.6, k * (HALF - 0.6)],
    ];
    for (let i = 1; i < horn.length; i++) {
      kit.rod(horn[i - 1], horn[i], 1.65, steel, g, 20);
      kit.ball(horn[i], 1.65, steel, g);
    }
    kit.ball(horn[0], 1.65, steel, g);
  }
  kit.mesh(kit.keep(new SphereGeometry(R, 40, 28)), iron, g).position.y = -DROP;
  if (!ghost) {
    // the flat foot it stands on, and a painted band
    kit.rod([0, -DROP - R + 2.2, 0], [0, -DROP - R + 0.1, 0], 5.2, kit.rubber, g, 32);
    const band = kit.hoop([0, -DROP, 0], R + 0.04, 0.22, kit.ironEdge, g);
    band.rotation.x = Math.PI / 2;
  }
  kit.weld(g);
  return g;
}

/** out along the arms, from the shoulders through the hands */
const along = (P: Pose): V3 => norm(sub(hands(P), mix3(P.shoulder.R, P.shoulder.L, 0.5)));
const bell = (P: Pose): V3 => madd(hands(P), along(P), DROP);
const swing = (g: Group) => (P: Pose) => lay(g, hands(P), [0, 0, 1], madd([0, 0, 0], along(P), -1));

/** The knees turned out a little more than they're drawn, over the toes, so the bell has room between them. How far they bend stays the same. */
const kneesOut = (P: Pose, deg: number): Pose => {
  const one = (s: Side) => {
    const L = P.legs[s];
    const { ankle, dir, up } = L;
    return legTo(P, s, { ankle, dir, up, knee: rot(sub(L.knee, mix3(L.hip, ankle, 0.5)), norm(sub(ankle, L.hip)), sign(s) * deg) });
  };
  return { ...P, legs: { R: one('R'), L: one('L') } };
};

const lift: Lift3D = {
  // (near side-on, or the leg hides the bell at the bottom)
  open: { yaw: 16, pitch: 8 },
  more: [{ id: 'front', label: 'Front', yaw: 82, pitch: 7 }],
  grip: { bar: [0, 0, 1] },
  bend: true,
  // the fists go side by side on the handle
  hold: (P) => kneesOut(nudge(P, [0, 0, 1]), 6),
  build(kit, set) {
    const g = kettlebell(kit);
    set.add(g);
    return { update: swing(g) };
  },
  ghost(kit, set, glass) {
    const group = kettlebell(kit, glass);
    set.add(group);
    return { group, update: swing(group) };
  },
  travel: bell,
  curved: true,
  arcs: [
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
    { id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag },
  ],
  marks: ['low', atHip, 'high'],
  faults: {
    squat: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee', view: SIDE },
    arms: { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = { 'kettlebell-swing': lift };
