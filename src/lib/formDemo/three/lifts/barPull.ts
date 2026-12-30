import { Group } from 'three';
import type { Pose } from '../../body';
import { add, madd, sstep, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { foot } from './benches';
import { carry, dipBelt, k, SIDE, station, still } from './bodyweight';
import { atHead, beside, both, elbow, elbowTag, type Mark } from './parts';

/** Pulling up to a bar: three pull-ups on a station, and a row hanging under a low bar. The hands stay still and the body moves, so the path is the body's. */

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag };
const atHand: Mark = (P, _l, _h, s) => add(P.arms[s].h, [0, 6, 0]);
const BACK = { yaw: -78, pitch: 4 };

/* ---------- pull-ups ---------- */

const BAR = 232;
/** Posts ahead, since the back is what works and what's looked at. */
const POSTS = 56;
/** The body swings back a little as the face comes up to the bar, so the bar passes in front of it: the drawing's goes through the chin. */
const past = (back: number) => (P: Pose) => {
  const by = back * sstep(BAR - 52, BAR - 20, P.neck[1]);
  return nudge(carry(P, [-by, 0, 0]), [by, 0, 0]);
};
const pulls = {
  open: { yaw: -36, pitch: 5 },
  travel: beside(27, (P) => P.hip),
  arcs: [elbows],
  marks: [atHand, atHead, 'low'],
  frame: [-40, 40].map((z): V3 => [0, BAR + 8, z]),
} satisfies Partial<Lift3D>;
const shortOf = { at: (P: Pose) => [P.head], r: 13, view: SIDE };

const pullUp: Lift3D = {
  ...pulls,
  hold: past(6),
  grip: { bar: [0, 0, 1] },
  build(kit, set) {
    const g = new Group();
    station(kit, g, { y: BAR, posts: POSTS });
    set.add(g);
    kit.weld(g, false);
    return { update: dipBelt(kit, set, { ahead: 17, down: 34 }) };
  },
  faults: { half: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: BACK }, short: shortOf },
};

const chinUp: Lift3D = {
  ...pulls,
  hold: past(6.5),
  grip: { bar: [0, 0, 1] },
  build: still((kit, g) => station(kit, g, { y: BAR, posts: POSTS })),
  faults: { half: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: SIDE }, short: shortOf },
};

const neutral: Lift3D = {
  ...pulls,
  grip: { bar: [1, 0, 0] },
  build: still((kit, g) => station(kit, g, { y: BAR, posts: POSTS + 14, handles: 24 })),
  faults: { half: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: SIDE }, short: shortOf },
};

/* ---------- inverted row ---------- */

const LOW: V3 = [-6, 102, 0];
/** the breastbone, where the bar meets it */
const chest = (P: Pose): V3 => madd(madd(P.waist, P.thorax.u, 17), P.thorax.f, 17);
const inverted: Lift3D = {
  open: { yaw: 26, pitch: 14 },
  grip: { bar: [0, 0, 1] },
  build: still((kit, g) => {
    // a bar in the hooks of two short uprights
    const [x, y] = LOW;
    for (const s of [-1, 1]) {
      const near = kit.screen([0, 0, s])(kit.frame, 0.12);
      const z = s * 60;
      kit.beam([x - 8, 1, z], [x - 8, y + 16, z], 7, 6, near, g);
      kit.beam([x - 5, y - 2.8, z], [x + 4, y - 2.8, z], 2.6, 5, near, g);
      kit.beam([x + 3.6, y - 3.4, z], [x + 3.6, y + 3, z], 1.8, 5, near, g);
      kit.beam([x - 42, 3, z], [x + 32, 3, z], 6, 7, kit.frame, g);
      for (const e of [x - 42, x + 32]) kit.box([e, 2.8, z], [2.4, 5.6, 7.6], 0.8, kit.rubber, g);
    }
    foot(kit, g, x - 42, 126);
    kit.rod([x, y, -92], [x, y, 92], 1.45, kit.steel, g, 24);
    for (const s of [-1, 1]) kit.rod([x, y, s * 66], [x, y, s * 92], 2.4, kit.screen([0, 0, s])(kit.steel, 0.3), g, 24);
  }),
  travel: (P) => add(chest(P), [0, 0, 22]),
  arcs: [elbows],
  marks: ['low', 'high', (P, _l, _h, s) => madd(P.waist, P.pelvis.r, 15 * k(s))],
  faults: {
    sag: { at: (P) => [P.hip], r: 13, view: SIDE },
    short: { at: (P) => [chest(P)], r: 9, arc: 'elbow', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'weighted-pull-up': pullUp,
  'chin-up': chinUp,
  'neutral-grip-pull-up': neutral,
  'inverted-row': inverted,
};
