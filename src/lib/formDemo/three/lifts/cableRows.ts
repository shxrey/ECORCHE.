import type { Group } from 'three';
import type { Pose } from '../../body';
import { mix3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { braced, closeHandle, footPlates, holding, neutral, onCable, OVER, straightBar, type Handle } from './cables';
import { clear } from './clear';
import { atElbow, atHead, beside, both, elbow, elbowTag, hands } from './parts';

/** Seated cable rows: feet braced on a plate, the cable running low and straight from the stack. */

const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 11, tag: elbowTag }];
const SIDE = { yaw: 8, pitch: 5 };

/** a seat at `top` on a frame that runs along the floor to the column, and the plates the feet are on */
const bench = (top: number, to: number) => (kit: Kit, g: Group, start: Pose) => {
  kit.padAt([2, top, 0], 42, 34, 7, g);
  kit.beam([-8, 1, 0], [-8, top - 8, 0], 6, 6, kit.frame, g);
  kit.beam([14, 1, 0], [14, top - 8, 0], 6, 6, kit.frame, g);
  kit.beam([-22, 3, 0], [to, 3, 0], 6, 6, kit.frame, g);
  kit.beam([-19, 3, -20], [-19, 3, 20], 6, 5, kit.frame, g);
  for (const k of [-1, 1]) kit.box([-19, 2.8, k * 20], [6.6, 5.6, 2.4], 0.8, kit.rubber, g);
  footPlates(kit, g, start, to - 15);
};

/* ---------- the program's three: a straight bar, a close handle, a wide bar ---------- */

const LOW = { x: 118, y: 40, reach: 21, top: 190 };
const FEET = { swing: 11, tilt: 47 };

/** Over the knees, not through them: only a row that rocks far forward comes that low. */
function overKnees(P: Pose): Pose {
  const h = hands(P);
  let up = 0;
  for (const L of [P.legs.R, P.legs.L])
    for (const [a, b, r, q] of [
      [L.hip, L.knee, 9.5, 8],
      [L.knee, L.ankle, 7.5, 5],
    ] as const)
      for (let i = 0; i <= 10; i++) {
        const c = mix3(a, b, i / 10);
        const by = r + ((q - r) * i) / 10 + 1.7;
        const dx = h[0] - c[0];
        if (Math.abs(dx) < by) up = Math.max(up, c[1] + Math.sqrt(by * by - dx * dx) - h[1]);
      }
  return up > 0 && up < 16 ? nudge(P, [0, up, 0]) : P;
}

const over = holding(OVER);
/** `out`: how far to the side its path is drawn, clear of the hands. */
const row = (handle: Handle, held: ReturnType<typeof holding>, out: number): Lift3D => ({
  ...onCable({ column: LOW, handle, on: bench(39.2, 107) }),
  open: { yaw: 22, pitch: 10 },
  grip: held.grip,
  hold: (P) => held.palms(overKnees(clear(braced(P, FEET)))),
  travel: beside(out),
  arcs: elbows,
  marks: [atHead, atElbow, 'low'],
  faults: {
    swing: { at: (P) => [P.waist], r: 12, view: SIDE },
    arms: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow', view: SIDE },
    shrug: { at: (P) => both((s) => P.shoulder[s]), r: 8, view: { yaw: -60, pitch: 10 } },
  },
  // the pulley and the front of the column, so it's plain what the cable runs to
  frame: [[112, 40, 0]],
});

/* ---------- the wide-grip row, from a low seat ---------- */

const NEAR = { x: 122, y: 44, reach: 20, top: 190 };
const wide: Lift3D = {
  ...onCable({
    column: NEAR,
    handle: straightBar(53, [33, 51]),
    on: bench(22.2, 111),
  }),
  open: { yaw: -40, pitch: 14 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: over.grip,
  hold: (P) => over.palms(overKnees(clear(braced(P, { tilt: 47 })))),
  travel: beside(58),
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: {
    fault: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE },
    tuck: { at: (P) => both((s) => P.arms[s].e), r: 8, view: { yaw: -62, pitch: 13 } },
  },
  frame: [
    [NEAR.x - 8, NEAR.y, 0],
    [59, 70, 56],
    [-50, 70, 0],
  ],
};

export const LIFTS: Record<string, Lift3D> = {
  'seated-cable-row': row(straightBar(29, [13, 27]), over, 34),
  'close-grip-row': row(closeHandle(6), holding(neutral(LOW)), 22),
  'flexion-row': row(straightBar(42, [24, 40]), over, 47),
  'wide-grip-cable-row': wide,
};
