import type { MuscleId, MuscleUse } from '@/lib/formDemo/muscles';
import type { ActivationRow, Exercise } from './types';

/**
 * Which muscles light up on the muscle map (C9/U3 in the redesign review):
 * an exercise's, from its own activation rows (the % of a maximal effort
 * shown under its cues, in the same colours), and Week's muscles, from the
 * Volume section's list.
 */

/** The figure's muscle for one activation row (its colour family and words). */
export function muscleOfRow(row: ActivationRow): MuscleId {
  const l = row.label.toLowerCase();
  switch (row.tone) {
    case 'chest':
      return l.includes('upper') ? 'upperChest' : l.includes('lower') ? 'lowerChest' : 'chest';
    case 'delt':
      return l.includes('side') ? 'sideDelt' : 'frontDelt';
    case 'reardelt':
      return 'rearDelt';
    case 'tri':
      return l.includes('long') ? 'tricepsLong' : l.includes('lateral') ? 'tricepsLateral' : 'triceps';
    case 'bicep':
      return l.includes('brachialis') ? 'brachialis' : 'biceps';
    case 'forearm':
      return l.includes('brachialis') ? 'brachialis' : l.includes('extensor') ? 'forearmExtensors' : 'forearmFlexors';
    case 'lat':
      return 'lats';
    case 'midback':
      return l.includes('lower back') ? 'lowerBack' : 'midBack';
    case 'trap':
      return 'upperTraps';
    case 'core':
      return l.includes('oblique') ? 'obliques' : l.includes('hip flex') ? 'hipFlexors' : l.includes('lower') ? 'lowerAbs' : 'abs';
    case 'quad':
      return l.includes('rectus femoris') ? 'rectusFemoris' : 'quads';
    case 'ham':
      return 'hamstrings';
    case 'glute':
      return 'glutes';
    case 'calf':
      return l.includes('soleus') ? 'soleus' : 'gastrocnemius';
    default:
      return 'abs';
  }
}

/** An exercise's muscles, from its activation rows: how hard each works, in the row's colour. */
export function musclesOf(ex: Exercise): MuscleUse[] {
  const out = new Map<MuscleId, MuscleUse>();
  for (const block of ex.blocks)
    for (const item of block.items) {
      if (item.kind !== 'activation') continue;
      for (const row of item.rows) {
        const m = muscleOfRow(row);
        const act = row.pct / 100;
        const had = out.get(m);
        if (!had || had.act < act) out.set(m, { m, act, tone: row.tone });
      }
    }
  return [...out.values()];
}

/** Week's muscles (the Volume section's, lower-cased) on the figure. */
export const WEEK_MUSCLES: Record<string, MuscleId[]> = {
  chest: ['chest'],
  'front delts': ['frontDelt'],
  'lateral delts': ['sideDelt'],
  'rear delts': ['rearDelt'],
  back: ['lats', 'midBack'],
  biceps: ['biceps', 'brachialis'],
  triceps: ['triceps'],
  'upper traps': ['upperTraps'],
  forearms: ['forearmFlexors', 'forearmExtensors'],
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  calves: ['gastrocnemius', 'soleus'],
  'abs / core': ['abs', 'obliques'],
};
