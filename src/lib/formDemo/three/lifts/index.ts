import { GROUP_3D, type LiftGroup } from '@/content/formDemos/three';
import type { Lift3D } from '../lift';

/** Where each group of lifts is. Opening one loads its own group's file and no other's. */
export const FILES: Record<LiftGroup, () => Promise<{ LIFTS: Record<string, Lift3D> }>> = {
  'barbell-squats': () => import('./barbellSquats'),
  'barbell-hinges': () => import('./barbellHinges'),
  'barbell-upper': () => import('./barbellUpper'),
  'barbell-bench': () => import('./barbellBench'),
  'barbell-braced': () => import('./barbellBraced'),
  landmine: () => import('./landmine'),
  'ez-bar': () => import('./ezBar'),
  'cable-station': () => import('./cableStation'),
  'cable-rows': () => import('./cableRows'),
  'cable-bar': () => import('./cableBar'),
  'cable-rope': () => import('./cableRope'),
  'cable-cuff': () => import('./cableCuff'),
  'cable-single': () => import('./cableSingle'),
  'cable-pair': () => import('./cablePair'),
  'dumbbell-press': () => import('./dumbbellPress'),
  'dumbbell-fly': () => import('./dumbbellFly'),
  'dumbbell-prone': () => import('./dumbbellProne'),
  'dumbbell-curl': () => import('./dumbbellCurl'),
  'dumbbell-braced': () => import('./dumbbellBraced'),
  'dumbbell-arms': () => import('./dumbbellArms'),
  'dumbbell-raises': () => import('./dumbbellRaises'),
  'dumbbell-hinges': () => import('./dumbbellHinges'),
  'dumbbell-legs': () => import('./dumbbellLegs'),
  'dumbbell-carries': () => import('./dumbbellCarries'),
  'machine-press': () => import('./machinePress'),
  'machine-squat': () => import('./machineSquat'),
  'machine-curl': () => import('./machineCurl'),
  'machine-hips': () => import('./machineHips'),
  'machine-calves': () => import('./machineCalves'),
  'machine-push': () => import('./machinePush'),
  'machine-pull': () => import('./machinePull'),
  'machine-rows': () => import('./machineRows'),
  'machine-flyes': () => import('./machineFlyes'),
  'machine-arms': () => import('./machineArms'),
  'smith-press': () => import('./smithPress'),
  'smith-legs': () => import('./smithLegs'),
  'hex-bar': () => import('./hexBar'),
  kettlebell: () => import('./kettlebell'),
  'bar-pull': () => import('./barPull'),
  'bar-core': () => import('./barCore'),
  dips: () => import('./dips'),
  floor: () => import('./floor'),
  kneeling: () => import('./kneeling'),
  'body-pads': () => import('./bodyPads'),
};

export async function loadLift(id: string): Promise<Lift3D> {
  const group = GROUP_3D.get(id);
  const lift = group && (await FILES[group]()).LIFTS[id];
  if (!lift) throw new Error(`no 3D set for ${id}`);
  return lift;
}
