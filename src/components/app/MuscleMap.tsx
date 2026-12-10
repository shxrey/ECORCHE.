'use client';

import { createContext, useContext, useId, type ReactNode } from 'react';
import { MAP_LAYERS, MUSCLE_MAP } from '@/content/muscleMap';
import { MUSCLE_TONE, type MuscleUse } from '@/lib/formDemo/muscles';

const SIDES = ['front', 'back'] as const;

/** The id prefix of the figure drawn once around these maps (MuscleMapFigures), if any. */
const Figures = createContext<string | null>(null);

/**
 * The figure (outline, parts, hair, front and back) drawn once for a stretch
 * of page with many muscle maps: Program's cards, which otherwise repeat it
 * whole, about 39 KB each. The maps inside point at it with <use>.
 *
 * Nothing styles these shapes. Each map's <use> carries its layer's class
 * (mm-sil, mm-b, mm-hair in form-demo.css), and its fill and stroke reach the
 * copy by inheritance, light mode's colours included. Keep it that way:
 * selectors don't reach into a <use>'s copy the same way in every browser
 * (Safari's WebKit differs), but inheritance does.
 *
 * It sits in the same page as its maps, with ids of its own (useId): Next.js
 * keeps a page the lifter just left in the document, hidden, so two copies can
 * be there at once, and each map points at its own page's.
 */
export function MuscleMapFigures({ children }: { children: ReactNode }) {
  const prefix = `mm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Figures.Provider value={prefix}>
      <svg className="mm-figures" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          {SIDES.flatMap((side) =>
            MAP_LAYERS.map((layer) => {
              const d = MUSCLE_MAP[side].layers[layer];
              return d ? <path key={side + layer} id={`${prefix}-${side}-${layer}`} d={d} /> : null;
            }),
          )}
        </defs>
      </svg>
      {children}
    </Figures.Provider>
  );
}

/**
 * The muscle map (C9 and U3 in the redesign review): the lifter from the
 * front and the back, the muscles in `uses` lit in their colours, brighter
 * the harder they work (or, on Week, the more of their sets are done). The
 * same figure as the form demos, drawn ahead of time (scripts/muscle-map.ts),
 * so it costs no drawing on the phone. Inside MuscleMapFigures it reuses that
 * figure; anywhere else it draws its own.
 */
export function MuscleMap({ uses, label, className }: { uses: readonly MuscleUse[]; label: string; className?: string }) {
  const figures = useContext(Figures);
  return (
    <div className={className ? `muscle-map ${className}` : 'muscle-map'} role="img" aria-label={label}>
      {SIDES.map((side) => {
        const view = MUSCLE_MAP[side];
        return (
          <svg key={side} viewBox={view.box.join(' ')} aria-hidden="true" focusable="false">
            {figures ? (
              MAP_LAYERS.map((layer) => (view.layers[layer] ? <use key={layer} className={`mm-${layer}`} href={`#${figures}-${side}-${layer}`} /> : null))
            ) : (
              <g dangerouslySetInnerHTML={{ __html: view.body }} />
            )}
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
