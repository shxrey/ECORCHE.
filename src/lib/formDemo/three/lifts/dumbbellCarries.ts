import type { Side } from '../../body';
import type { V3 } from '../../math';
import type { Lift3D } from '../lift';
import { AHEAD, aside, dumbbells, FRONT, SIDE } from './dumbbells';
import { atHead } from './parts';

/** Walks with a dumbbell in each hand, or in one. */

const SQUARE: Lift3D['more'] = [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }];
/** the longest stride, heel to toe */
const STRIDE = [-46, 50].flatMap((x) => [-12, 12].map((z): V3 => [x, 1, z]));

const pair = dumbbells({ thumb: AHEAD, half: 15, r: 9 });
const farmer: Lift3D = {
  ...pair,
  hold: (P) => pair.palms(aside(P, 32.5)),
  open: { yaw: 40, pitch: 8 },
  more: SQUARE,
  // (the weights hardly move: it's the feet that go somewhere)
  travel: (P, s) => P.legs[s].ankle,
  arcs: [],
  marks: [(P, _l, _h, s) => P.arms[s].h, atHead, (P, _l, _h, s) => P.legs[s].toe],
  faults: { slump: { at: (P) => [P.neck], r: 12, view: SIDE }, long: { at: (P, s) => [P.legs[s].ankle], r: 9, view: SIDE } },
  frame: STRIDE,
};

const RIGHT: readonly Side[] = ['R'];
const one = dumbbells({ thumb: AHEAD, sides: RIGHT, half: 15, r: 9.5 });
const suitcase: Lift3D = {
  ...one,
  hold: (P) => one.palms(aside(aside(P, 33, RIGHT), 31, ['L'])),
  one: 'R',
  open: { yaw: 66, pitch: 7 },
  more: SQUARE,
  travel: (P) => P.legs.R.ankle,
  arcs: [],
  marks: [(P) => P.arms.R.h, (P) => P.waist, atHead],
  faults: { toward: { at: (P) => [P.neck], r: 12, view: FRONT }, away: { at: (P) => [P.shoulder.L], r: 10, view: FRONT } },
};

export const LIFTS: Record<string, Lift3D> = { 'farmer-carry': farmer, 'suitcase-carry': suitcase };
