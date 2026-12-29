import type { Pose } from '../../body';
import type { Lift3D } from '../lift';
import { clear } from './clear';
import { atBack, atElbow, atHead, bar, beside, both, elbow, elbowTag, hip, hipTag, LOADED, plates } from './parts';

/** Curls, rows, a shrug and an overhead press with a barbell, all of them standing. */

const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag };
const hips: Lift3D['arcs'][number] = { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag };
const SIDE = { yaw: 8, pitch: 5 };
const VIEWS: Lift3D['more'] = [
  { id: 'side', label: 'Side', yaw: 0, pitch: 3 },
  { id: 'front', label: 'Front', yaw: 90, pitch: 5 },
];

/** the bar stops at the skin: the thighs, the shirt, the ribs */
const onBody = (P: Pose) => clear(P);

/* ---------- curls ---------- */

/** a short bar with its weights fixed on */
const fixed = bar({ half: 63, sleeve: 43, plates: [[49, 10, 4]] });
const curl: Lift3D = {
  open: { yaw: 34, pitch: 8 },
  more: VIEWS,
  grip: { bar: [0, 0, 1] },
  hold: onBody,
  build: fixed.build,
  ghost: fixed.ghost,
  travel: beside(31),
  arcs: [elbows],
  marks: ['low', 'high', atElbow],
  faults: {
    drift: { at: (P) => both((s) => P.arms[s].e), r: 8, view: SIDE },
    short: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE },
  },
  frame: plates(0, 84).map(([x, y, z]) => [x * 0.45, y, z * 0.65]),
};
const drag: Lift3D = {
  ...curl,
  faults: {
    arc: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE },
    rock: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE },
  },
};

/* ---------- rows ---------- */

const rowBar = bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
const row: Lift3D = {
  open: { yaw: 26, pitch: 10 },
  grip: { bar: [0, 0, 1] },
  hold: onBody,
  build: rowBar.build,
  ghost: rowBar.ghost,
  travel: beside(38),
  arcs: [elbows, hips],
  marks: [atBack, 'high', 'low'],
  faults: {
    upright: { at: (P) => [P.neck], r: 11, arc: 'hip', view: SIDE },
    short: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow', view: SIDE },
  },
  // the head, standing up too far
  frame: [[10, 163, 0]],
  wide: plates(16, 46, 82),
};
const pendlay: Lift3D = {
  ...row,
  faults: {
    rise: { at: (P) => [P.neck], r: 11, arc: 'hip', view: SIDE },
    round: { at: (P) => [P.waist], r: 12, view: SIDE },
  },
  frame: [[18, 137, 0]],
  wide: plates(16, 23, 70),
};

/* ---------- shrug ---------- */

const shrugBar = bar(LOADED);
const shrug: Lift3D = {
  open: { yaw: 48, pitch: 8 },
  grip: { bar: [0, 0, 1] },
  hold: (P) => clear(P, { hang: true }),
  build: shrugBar.build,
  ghost: shrugBar.ghost,
  travel: beside(38),
  arcs: [elbows],
  marks: [atHead, (P, _l, _h, s) => P.shoulder[s], 'low'],
  faults: {
    roll: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE },
    arms: { at: (P) => both((s) => P.arms[s].e), r: 8, arc: 'elbow' },
    short: { at: (P) => both((s) => P.shoulder[s]), r: 9 },
  },
  wide: plates(6, 78, 90),
};

/* ---------- overhead press ---------- */

const press: Lift3D = {
  open: { yaw: 36, pitch: 7 },
  grip: { bar: [0, 0, 1] },
  hold: onBody,
  build: rowBar.build,
  ghost: rowBar.ghost,
  travel: beside(40),
  arcs: [elbows],
  marks: ['low', 'high', atHead],
  faults: {
    arch: { at: (P) => [P.waist], r: 12, view: SIDE },
    forward: { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE },
    half: { at: (P) => both((s) => P.arms[s].h), r: 8, arc: 'elbow' },
  },
  plumb: { x: 4, top: 215 },
  frame: [
    [4, 210, 30],
    [4, 210, -30],
  ],
  wide: plates(6, 146, 200),
};

export const LIFTS: Record<string, Lift3D> = {
  'barbell-curl': curl,
  'drag-curl': drag,
  'barbell-row': row,
  'pendlay-row': pendlay,
  'barbell-shrug': shrug,
  'barbell-overhead-press': press,
};
