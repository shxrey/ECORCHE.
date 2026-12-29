/**
 * The demos that play in live 3D, by the equipment they share. Each group's
 * file in src/lib/formDemo/three/lifts/ holds its lifts' equipment and
 * landmarks, and loads only when one of them opens. Every other demo, and
 * these too where a browser can't draw 3D, plays as the flat drawing.
 *
 * Kept apart from those files so knowing it doesn't load any 3D code. A lift
 * goes on this list once the author has approved how it looks.
 */
const GROUPS = {
  barbell: ['back-squat', 'barbell-rdl'],
  'barbell-bench': ['bench-press'],
  'cable-station': ['wide-pulldown'],
} as const;

export type LiftGroup = keyof typeof GROUPS;
export const GROUP_3D: ReadonlyMap<string, LiftGroup> = new Map(Object.entries(GROUPS).flatMap(([group, ids]) => ids.map((id) => [id, group as LiftGroup] as const)));
export const IN_3D: ReadonlySet<string> = new Set(GROUP_3D.keys());
