'use client';

import { useId, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { MUSCLE_MAP } from '@/content/muscleMap';
import { MUSCLE_TONE, type MuscleId } from '@/lib/formDemo/muscles';

/** One of Week's muscles (a Volume card's) on the figure: its outlines and how lit it is. */
export interface FigureMuscle {
  /** the Volume card's name, e.g. "Front Delts" */
  name: string;
  ids: readonly MuscleId[];
  /** the share of its planned sets done, 0–1 */
  share: number;
  /** the extra bloom once its sets reach the growth zone, 0–1 */
  surge: number;
}

/**
 * Week's figure (U7 in the redesign review): the muscle map's lifter from
 * the front and the back, every one of Week's muscles faintly lit so the
 * whole body reads, the worked ones glowing (a blurred bloom under the
 * muscle, as strong as the share of its sets done, and a wider one once its
 * sets reach the growth zone, with a hot core once its target is met).
 * Pointing at or tapping a muscle picks it, in step with its row; the
 * picked one pulses, and one pointed at while another is pinned is only
 * outlined (peek). Program's small maps stay MuscleMap.tsx.
 */
export function WeekFigure({
  muscles,
  active,
  peek = null,
  onHover,
  onPick,
  label,
}: {
  muscles: readonly FigureMuscle[];
  /** the muscle shown in the detail, if any */
  active: string | null;
  /** a muscle pointed at while another is pinned: outlined faintly, without taking the detail */
  peek?: string | null;
  onHover: (name: string | null) => void;
  onPick: (name: string) => void;
  label: string;
}) {
  // filters of its own for each view, so either SVG draws its glow alone (and Next.js can keep
  // another page's copy of this figure in the document, hence the id)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  // only the figure's own muscles: <body> has a data-group too (the training day's group)
  const nameAt = (e: PointerEvent | MouseEvent) => (e.target as Element).closest<SVGElement>('path.wf-m')?.dataset.group ?? null;
  const pointer = {
    // a mouse or pen points; a finger only taps (onClick), so a tap doesn't leave a "hover" behind
    onPointerOver: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') onHover(nameAt(e));
    },
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') onHover(null);
    },
    onClick: (e: MouseEvent) => {
      const name = nameAt(e);
      if (name) onPick(name);
    },
  };

  return (
    <div className="muscle-map week-map week-figure" role="img" aria-label={label} data-active={active ?? undefined} {...pointer}>
      {(['front', 'back'] as const).map((side) => {
        const view = MUSCLE_MAP[side];
        const glow = `wf-glow-${uid}-${side}`;
        const surge = `wf-surge-${uid}-${side}`;
        const core = `wf-core-${uid}-${side}`;
        const paths = muscles.flatMap((mu) =>
          mu.ids.flatMap((id) => {
            const d = view.muscles[id];
            return d ? [{ mu, id, d, tone: MUSCLE_TONE[id] }] : [];
          }),
        );
        const state = (name: string) => (name === active ? ' on' : name === peek ? ' peek' : '');
        return (
          <svg key={side} xmlns="http://www.w3.org/2000/svg" viewBox={view.box.join(' ')} aria-hidden="true" focusable="false">
            <defs>
              <filter id={glow} x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="3.4" />
              </filter>
              <filter id={surge} x="-120%" y="-120%" width="340%" height="340%">
                <feGaussianBlur stdDeviation="7.5" />
              </filter>
              <filter id={core} x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="1.4" />
              </filter>
            </defs>
            <g dangerouslySetInnerHTML={{ __html: view.body }} />
            {/* the bloom: wide for muscles in the growth zone, then each worked muscle's own, and a hot core once its target is met */}
            <g className="wf-blooms" aria-hidden="true">
              {paths.map(({ mu, id, d, tone }) =>
                mu.surge > 0 ? (
                  <path key={`s-${id}`} className={`wf-surge fd-t-${tone}${state(mu.name)}`} d={d} filter={`url(#${surge})`} style={{ '--o': (0.45 + 0.55 * mu.surge).toFixed(3) } as CSSProperties} />
                ) : null,
              )}
              {paths.map(({ mu, id, d, tone }) =>
                mu.share > 0 ? (
                  <path key={`g-${id}`} className={`wf-glow fd-t-${tone}${state(mu.name)}`} d={d} filter={`url(#${glow})`} style={{ '--o': (0.55 + 0.45 * Math.sqrt(mu.share)).toFixed(3) } as CSSProperties} />
                ) : null,
              )}
              {paths.map(({ mu, id, d, tone }) =>
                mu.share >= 1 ? <path key={`c-${id}`} className={`wf-core fd-t-${tone}${state(mu.name)}`} d={d} filter={`url(#${core})`} /> : null,
              )}
              {paths.map(({ mu, id, d, tone }) =>
                mu.name === active ? <path key={`p-${id}`} className={`wf-pulse fd-t-${tone}`} d={d} filter={`url(#${glow})`} /> : null,
              )}
            </g>
            {paths.map(({ mu, id, d, tone }) => (
              <path
                key={id}
                className={`fd-m wf-m fd-t-${tone}${state(mu.name)}`}
                d={d}
                data-group={mu.name}
                data-unlit={!mu.share || undefined}
                // a little sets done already reads (square root), while untouched muscles stay faint
                style={{ '--o': (mu.share > 0 ? 0.36 + 0.64 * Math.sqrt(mu.share) : 0.24).toFixed(3) } as CSSProperties}
              />
            ))}
          </svg>
        );
      })}
    </div>
  );
}
