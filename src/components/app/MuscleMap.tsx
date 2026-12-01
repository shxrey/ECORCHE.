import { MUSCLE_MAP } from '@/content/muscleMap';
import { MUSCLE_TONE, type MuscleUse } from '@/lib/formDemo/muscles';

/**
 * The muscle map (C9 and U3 in the redesign review): the lifter from the
 * front and the back, the muscles in `uses` lit in their colours, brighter
 * the harder they work (or, on Week, the more of their sets are done). The
 * same figure as the form demos, drawn ahead of time (scripts/muscle-map.ts),
 * so it costs no drawing on the phone.
 */
export function MuscleMap({ uses, label, className }: { uses: readonly MuscleUse[]; label: string; className?: string }) {
  return (
    <div className={className ? `muscle-map ${className}` : 'muscle-map'} role="img" aria-label={label}>
      {(['front', 'back'] as const).map((side) => {
        const view = MUSCLE_MAP[side];
        return (
          <svg key={side} viewBox={view.box.join(' ')} aria-hidden="true" focusable="false">
            <g dangerouslySetInnerHTML={{ __html: view.body }} />
            {uses.map((u) => {
              const d = view.muscles[u.m];
              if (!d) return null;
              const opacity = Math.min(1, 0.14 + 0.86 * Math.max(0, u.act));
              return <path key={u.m} className={`fd-m fd-t-${u.tone ?? MUSCLE_TONE[u.m]}`} d={d} style={{ opacity }} />;
            })}
          </svg>
        );
      })}
    </div>
  );
}
