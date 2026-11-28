'use client';

import { useEffect, useRef, useState } from 'react';
import { DocumentLink } from '@/components/DocumentLink';
import { replayEntrance } from '@/components/training/cardBody';
import { days, exerciseByKey } from '@/content/program';
import type { Day } from '@/content/types';
import { useHydrated } from '@/lib/useHydrated';
import { useView } from '@/lib/view';
import { ExerciseInfoCard } from './ExerciseInfoCard';

/**
 * The long page's workout section, to read: all six days, the one picked in
 * the hero shown (the view store's, so "/#pushB" still opens Push B). Each
 * exercise opens to its cues and science. Logging happens on Train, which
 * needs an account (decided 28 Nov 2026), so each day ends with a way there.
 */
export function ProgramWorkout() {
  return (
    <div id="workout">
      {days.map((day) => (
        <ProgramDay key={day.id} day={day} />
      ))}
    </div>
  );
}

function ProgramDay({ day }: { day: Day }) {
  const hydrated = useHydrated();
  const view = useView();
  const shown = hydrated ? `${view.group}${view.day}` === day.id : day.active;
  const [openCard, setOpenCard] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // When the day is shown (on load too), its headings and cards play their entrance again.
  useEffect(() => {
    if (!hydrated || !shown) return;
    const t = setTimeout(() => {
      if (root.current) replayEntrance(root.current);
    }, 40);
    return () => clearTimeout(t);
  }, [hydrated, shown]);

  return (
    <div ref={root} className={shown ? 'day-content active' : 'day-content'} id={day.id}>
      <section className="section" id={day.sectionId}>
        <div className="section-eyebrow reveal">{day.eyebrow}</div>
        <h2 className="section-title reveal">
          {day.title} <span className="accent">{day.letter}</span>
        </h2>
        <p className="section-subtitle reveal" dangerouslySetInnerHTML={{ __html: day.subtitleHtml }} />
        <div className="exercise-list">
          {day.exerciseKeys.map((key) => (
            <ExerciseInfoCard
              key={key}
              exercise={exerciseByKey[key]}
              expanded={openCard === key}
              onToggle={() => setOpenCard((open) => (open === key ? null : key))}
            />
          ))}
        </div>
        <div className="day-train-cta reveal">
          <p>
            <strong>
              {day.title} {day.letter}: {day.exerciseKeys.length} exercises, {day.totalSets} sets.
            </strong>{' '}
            Log each set&apos;s weight, reps and RIR as you go, with a rest timer between sets.
          </p>
          <DocumentLink href={`/train#${day.id}`} className="day-train-btn">
            Train this session →
          </DocumentLink>
        </div>
      </section>
    </div>
  );
}
