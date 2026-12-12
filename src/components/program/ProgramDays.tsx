'use client';

import { useEffect, useRef, useState } from 'react';
import { MuscleMapFigures } from '@/components/app/MuscleMap';
import { replayEntrance } from '@/components/training/cardBody';
import { groupIntros } from '@/content/groups';
import type { DayLetter, Group } from '@/content/types';
import { routineDay } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useHydrated } from '@/lib/useHydrated';
import { DEFAULT_VIEW, useView } from '@/lib/view';
import { ExerciseInfoCard } from './ExerciseInfoCard';

/** The training week, in the order it's trained. */
const WEEK_ORDER: { group: Group; day: DayLetter }[] = [
  { group: 'legs', day: 'A' },
  { group: 'push', day: 'A' },
  { group: 'pull', day: 'A' },
  { group: 'legs', day: 'B' },
  { group: 'push', day: 'B' },
  { group: 'pull', day: 'B' },
];

/**
 * Program's overview: a tab per training day, and that day's exercises with
 * their sets × reps, RIR and the muscles they work, each opening to its cues
 * and science. It opens on the day Train is showing; picking a tab here
 * doesn't change Train. The colours follow the day shown (data-accent).
 * The cards' muscle maps share one drawing of the figure (MuscleMapFigures).
 */
export function ProgramDays() {
  const routine = useRoutine();
  const hydrated = useHydrated();
  const view = useView();
  const [picked, setPicked] = useState<{ group: Group; day: DayLetter } | null>(null);
  const shown = picked ?? (hydrated ? view : DEFAULT_VIEW);
  const dayId = `${shown.group}${shown.day}`;
  const day = routineDay(routine, dayId)!;
  const intro = groupIntros[shown.group];
  const [openCard, setOpenCard] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // A newly shown day's cards play their entrance, as on Train.
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      if (list.current) replayEntrance(list.current);
    }, 40);
    return () => clearTimeout(t);
  }, [hydrated, dayId]);

  const pick = (group: Group, letter: DayLetter) => {
    setPicked({ group, day: letter });
    setOpenCard(null);
  };

  return (
    <section className="program-days" data-accent={shown.group} aria-label="The six training days">
      <MuscleMapFigures>
        <div className="group-tabs program-day-tabs">
          {WEEK_ORDER.map(({ group, day: letter }) => {
            const active = group === shown.group && letter === shown.day;
            return (
              <button
                key={group + letter}
                type="button"
                className={active ? 'group-tab active' : 'group-tab'}
                data-tab-group={group}
                data-day={letter}
                aria-pressed={active}
                onClick={() => pick(group, letter)}
              >
                {groupIntros[group].label} {letter}
              </button>
            );
          })}
        </div>

        <div className="program-day" ref={list} id={`program-${dayId}`}>
          <div className="program-day-intro">
            <h2 className="program-day-title">
              {day.title} <span className="accent">{day.letter}</span>
            </h2>
            <p className="program-day-facts">
              {day.eyebrow} · {day.slots.length} exercises · {day.totalSets} sets · {intro.minutes} min
            </p>
            <p className="program-day-text" dangerouslySetInnerHTML={{ __html: day.subtitleHtml }} />
          </div>
          <div className="exercise-list">
            {day.slots.map((slot) => (
              <ExerciseInfoCard
                key={slot.key}
                exercise={slot.ex}
                expanded={openCard === slot.key}
                onToggle={() => setOpenCard((open) => (open === slot.key ? null : slot.key))}
              />
            ))}
          </div>
        </div>
      </MuscleMapFigures>
    </section>
  );
}
