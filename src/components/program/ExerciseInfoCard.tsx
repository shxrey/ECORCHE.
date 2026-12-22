'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { MuscleMap } from '@/components/app/MuscleMap';
import { animateBody } from '@/components/training/cardBody';
import { FormDemoSlot } from '@/components/training/FormDemoSlot';
import { mapUsesOf } from '@/lib/training/mapUses';
import { DetailBlockView, MetaPill } from '@/components/training/ExerciseDetails';
import type { Exercise } from '@/content/types';

/**
 * One exercise to read, not to log: the training card's header (number,
 * name, the muscles it works, sets × reps × RIR) and, opened, its cues,
 * muscle activation and sources. For where there's nothing to tick: the
 * long page's workout section and Program. Same markup and styles as the
 * training card (TrainingExerciseCard) without the set buttons and the
 * session log; `data-readonly` tidies the phone layout (overrides.css).
 * On Program it also carries the muscle map, and an opened card starts with
 * the exercise's form demo (loaded only then, and kept while it folds away).
 */
export function ExerciseInfoCard({ exercise: ex, expanded, onToggle }: { exercise: Exercise; expanded: boolean; onToggle: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (card.current && body.current && inner.current) animateBody(card.current, body.current, inner.current, expanded);
  }, [expanded]);

  // the form demo mounts when the card opens and stays until it has folded away
  const [demoOn, setDemoOn] = useState(false);
  useEffect(() => {
    if (expanded) return;
    const id = setTimeout(() => setDemoOn(false), 450);
    return () => clearTimeout(id);
  }, [expanded]);
  const toggle = () => {
    if (!expanded) setDemoOn(true);
    onToggle();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      toggle();
    }
  };

  const pillClass = ex.pillVariant ? `meta-pill ${ex.pillVariant}` : 'meta-pill';
  const muscles = useMemo(() => mapUsesOf(ex), [ex]);
  return (
    <div ref={card} className={expanded ? 'exercise-card reveal expanded' : 'exercise-card reveal'} data-exercise={ex.key} data-readonly="">
      <div className="exercise-header" onClick={toggle} role="button" tabIndex={0} aria-expanded={expanded} onKeyDown={onKey}>
        <div className="exercise-number">{ex.number}</div>
        <MuscleMap uses={muscles} className="card-map" label={`Works: ${ex.tags.map((t) => t.label).join(', ')}`} />
        <div className="exercise-info">
          <h3>
            {ex.name}
            {ex.nameSuffix ? ' ' : null}
            {ex.nameSuffix ? (
              <span style={{ color: ex.nameSuffix.tone === 'danger' ? 'var(--danger-bright)' : 'var(--ink-muted)', fontWeight: 600 }}>{ex.nameSuffix.text}</span>
            ) : null}
          </h3>
          <div className="muscle-tags">
            {ex.tags.map((tag) => (
              <span key={tag.label} className={`muscle-tag tag-${tag.tone}`}>
                {tag.label}
              </span>
            ))}
          </div>
        </div>
        <div className="exercise-meta">
          <MetaPill className={pillClass} label="Sets" value={ex.sets} />
          <MetaPill className={pillClass} label="Reps" value={ex.reps} />
          <MetaPill className={pillClass} label="RIR" value={ex.rir} />
        </div>
        <div className="expand-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>
      <div ref={body} className="exercise-body">
        <div ref={inner} className="exercise-body-inner">
          {demoOn || expanded ? <FormDemoSlot exKey={ex.key} /> : null}
          <div className="body-grid">
            {ex.blocks.map((block, i) => (
              <DetailBlockView key={i} block={block} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
