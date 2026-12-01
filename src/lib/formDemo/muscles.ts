import type { Side } from './body';

/**
 * The muscles the form demos and the muscle map can light, and the colour
 * family (the site's muscle tones, as on the tags and activation bars) each
 * takes by default. Kept apart from the drawing code so the muscle map can
 * use it without loading the engine.
 */

/** The muscles a demo can light, and the colour family (the site's muscle tones) each takes by default. */
export const MUSCLE_TONE = {
  chest: 'chest',
  upperChest: 'chest',
  lowerChest: 'chest',
  frontDelt: 'delt',
  sideDelt: 'delt',
  rearDelt: 'reardelt',
  triceps: 'tri',
  tricepsLong: 'tri',
  tricepsLateral: 'tri',
  biceps: 'bicep',
  brachialis: 'bicep',
  brachioradialis: 'forearm',
  forearmFlexors: 'forearm',
  forearmExtensors: 'forearm',
  lats: 'lat',
  midBack: 'midback',
  upperTraps: 'trap',
  lowerBack: 'midback',
  abs: 'core',
  lowerAbs: 'core',
  obliques: 'core',
  hipFlexors: 'core',
  glutes: 'glute',
  quads: 'quad',
  rectusFemoris: 'quad',
  hamstrings: 'ham',
  adductors: 'glute',
  gastrocnemius: 'calf',
  soleus: 'calf',
} as const;

export type MuscleId = keyof typeof MUSCLE_TONE;

export interface MuscleUse {
  m: MuscleId;
  /** how hard it works, 0–1 (the share of a maximal effort) */
  act: number;
  /** only one side works (one-arm lifts) */
  side?: Side;
  tone?: string;
}
