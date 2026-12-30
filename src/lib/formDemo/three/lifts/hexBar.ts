import { Group, type Material } from 'three';
import type { V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { atHead, atHip, beside, both, elbow, elbowTag, hands, hipTag, knee, kneeTag, plates } from './parts';

/** The trap bar: a hexagon to stand in, with a raised handle on each side. Nothing runs through the lifter. */

const SIDE = { yaw: 8, pitch: 5 };

/** how far its corners are ahead and behind, and out to the side; and where the sleeves start and end */
const CORNER = [31, 25] as const;
const JOINT = 56;
const END = 96;

interface Hex {
  /** how far out the handles are, and how high above the frame */
  z: number;
  raise: number;
  /** each side's plates: how far out, their radius and thickness */
  load: [number, number, number][];
}

/** The bar about the middle of its handles. A ghost is its outline alone: the frame, the handles and the plates' rims. */
function hexagon(kit: Kit, { z, raise, load }: Hex, ghost?: Material): Group {
  const g = new Group();
  const [x, w] = CORNER;
  const steel = ghost ?? kit.steel;
  const y = -raise;
  const ring: V3[] = [
    [x, y, w],
    [0, y, JOINT],
    [-x, y, w],
    [-x, y, -w],
    [0, y, -JOINT],
    [x, y, -w],
  ];
  ring.forEach((a, i) => {
    kit.rod(a, ring[(i + 1) % 6], 1.7, steel, g);
    kit.ball(a, 1.7, steel, g);
  });
  for (const k of [-1, 1] as const) {
    // the low handle joins the two slanted sides; the high one stands on it
    const long = (x * (JOINT - z)) / (JOINT - w);
    kit.rod([-long, y, k * z], [long, y, k * z], 1.3, steel, g);
    for (const d of [-1, 1]) {
      kit.rod([d * 13, y, k * z], [d * 11, 0, k * z], 1.2, steel, g);
      kit.ball([d * 11, 0, k * z], 1.35, steel, g);
    }
    kit.rod([-11, 0, k * z], [11, 0, k * z], 1.35, steel, g);
    if (!ghost) kit.rod([-8, 0, k * z], [8, 0, k * z], 1.6, kit.rubber, g);

    const near = ghost ? null : kit.screen([0, 0, k]);
    const sleeve = near ? near(kit.steel, 0.35) : ghost!;
    kit.rod([0, y, k * JOINT], [0, y, k * END], 2.45, sleeve, g, 28);
    kit.rod([0, y, k * (JOINT + 3)], [0, y, k * (JOINT + 5.4)], 3.5, sleeve, g, 28);
    if (!near) {
      for (const [off, r] of load) kit.hoop([0, y, k * off], r * 0.96, 0.9, ghost!, g);
      continue;
    }
    const edge = near(kit.ironEdge, 0.1);
    for (const [off, r, t] of load) {
      const plate = kit.plate(r, t, near(kit.iron, 0.1), edge);
      plate.position.set(0, y, k * off);
      g.add(plate);
    }
    // the outer plate's rim, which stays when the plate is glass, and the collar that holds them on
    const [off, r, t] = load[load.length - 1];
    kit.hoop([0, y, k * (off + t / 2 - 0.35)], r * 0.985, 0.3, near(kit.ironEdge, 0.5), g);
    kit.rod([0, y, k * (off + t / 2 + 0.3)], [0, y, k * (off + t / 2 + 2.6)], 3.3, edge, g, 28);
  }
  kit.weld(g);
  return g;
}

/** The bar in both hands. */
const hex = (o: Hex): Required<Pick<Lift3D, 'build' | 'ghost'>> => ({
  build(kit, set) {
    const g = hexagon(kit, o);
    set.add(g);
    return { update: (P) => void g.position.set(...hands(P)) };
  },
  ghost(kit, set, glass) {
    const group = hexagon(kit, o, glass);
    set.add(group);
    return { group, update: (P) => void group.position.set(...hands(P)) };
  },
});

/* ---------- deadlift ---------- */

const pullBar = hex({ z: 32, raise: 10.5, load: [[76, 22.5, 5]] });
const pull: Lift3D = {
  open: { yaw: 43, pitch: 12 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  grip: { bar: [1, 0, 0] },
  ...pullBar,
  travel: beside(32),
  // (measured as the readouts under the picture measure them, so they agree)
  arcs: [
    { id: 'hip', label: 'Hip', at: (P, s) => [P.neck, P.hip, P.legs[s].knee], r: 14, tag: hipTag },
    { id: 'knee', label: 'Knee', at: knee, r: 12, tag: kneeTag },
  ],
  marks: [(P, _l, _h, s) => P.legs[s].ball, 'high', atHip],
  faults: {
    short: { at: (P) => both((s) => P.arms[s].h), r: 9 },
    // (the knees give as the trunk tips, so the hip's angle hardly shows it)
    lean: { at: (P) => [P.neck], r: 11, view: SIDE },
  },
  wide: plates(2, 23, 71),
};

/* ---------- shrug ---------- */

const shrugBar = hex({ z: 27, raise: 9, load: [[74, 22.5, 4.6], [79, 22.5, 4.6]] });
const shrug: Lift3D = {
  open: { yaw: 48, pitch: 8 },
  grip: { bar: [1, 0, 0] },
  ...shrugBar,
  travel: beside(38),
  arcs: [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }],
  marks: [atHead, (P, _l, _h, s) => P.shoulder[s], 'low'],
  faults: {
    roll: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE },
    arms: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow' },
  },
  wide: plates(1, 69, 79),
};

export const LIFTS: Record<string, Lift3D> = {
  'trap-bar-deadlift': pull,
  'trap-bar-shrug': shrug,
};
