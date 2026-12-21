import { musclesOf, WEEK_MUSCLES } from '@/content/muscleUse';
import type { Exercise } from '@/content/types';
import type { MuscleId, MuscleUse } from '@/lib/formDemo/muscles';
import { weekMusclesOf } from './volume';

/**
 * The muscles to light on a map of an exercise: its activation rows' (the
 * protocol's and the library's), or, for an exercise with none (a lifter's
 * own), its muscle tags', the main one brightest. What "Form & science"
 * shows when there's no form demo to play.
 */
export function mapUsesOf(ex: Exercise): MuscleUse[] {
  const rows = musclesOf(ex);
  if (rows.length) return rows;
  const out = new Map<MuscleId, MuscleUse>();
  ex.tags.forEach((tag, i) => {
    const muscle = weekMusclesOf({ ...ex, tags: [tag] })[0];
    for (const m of (muscle && WEEK_MUSCLES[muscle]) || []) if (!out.has(m)) out.set(m, { m, act: i === 0 ? 0.85 : 0.55, tone: tag.tone });
  });
  return [...out.values()];
}
