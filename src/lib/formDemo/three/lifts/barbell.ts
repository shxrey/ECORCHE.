import { madd, mix3 } from '../../math';
import type { Lift3D } from '../lift';
import { bar, both, hands, hip, hipTag, knee, kneeTag, lowBack, plates } from './parts';

/** A barbell and nothing else. */

/* ---------- back squat ---------- */

const squatBar = bar({
  half: 96,
  sleeve: 70,
  plates: [
    [75, 22.5, 4.6],
    [80, 22.5, 4.6],
  ],
});
const squat: Lift3D = {
  open: { yaw: 27, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  build: squatBar.build,
  ghost: squatBar.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.28],
  arcs: [
    { id: 'knee', label: 'Knee', at: knee, r: 13, tag: kneeTag },
    { id: 'hip', label: 'Hip', at: hip, r: 13, tag: hipTag },
  ],
  marks: [
    (P, _l, _h, s) => mix3(P.arms[s].h, hands(P), 0.42),
    (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -11),
    'low',
    'high',
  ],
  faults: {
    cave: { at: (P) => both((s) => P.legs[s].knee), r: 9, view: { yaw: 76, pitch: 6 } },
    heels: { at: (P) => both((s) => P.legs[s].heel), r: 7 },
    round: { at: (P) => [lowBack(P)], r: 10, view: { yaw: -8, pitch: 6 } },
    goodmorning: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'hip' },
    half: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'knee', view: { yaw: 8, pitch: 5 } },
  },
  plumb: { x: 3.5, top: 168 },
  wide: plates(0, 95, 146),
};

/* ---------- Romanian deadlift ---------- */

const rdlBar = bar({ half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] });
const rdl: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 5 }],
  grip: { bar: [0, 0, 1] },
  build: rdlBar.build,
  ghost: rdlBar.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.45],
  arcs: [
    { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag },
    { id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag },
  ],
  marks: [
    (P) => madd(P.head, P.headF.u, 9),
    (P, _l, _h, s) => madd(P.legs[s].hip, P.pelvis.f, -12),
    'low',
    'high',
  ],
  faults: {
    round: { at: (P) => [madd(madd(P.waist, P.lumbar.f, -3), P.lumbar.u, -4)], r: 12 },
    squat: { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee' },
    drift: { at: (P) => both((s) => P.arms[s].h), r: 8, view: { yaw: 8, pitch: 5 } },
    lean: { at: (P) => [P.waist], r: 11, arc: 'hip', view: { yaw: 8, pitch: 5 } },
  },
  plumb: { x: 5, top: 120 },
  wide: plates(10, 50, 88),
};

export const LIFTS: Record<string, Lift3D> = { 'back-squat': squat, 'barbell-rdl': rdl };
