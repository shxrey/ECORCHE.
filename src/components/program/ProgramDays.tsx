'use client';

import { useEffect, useRef, useState } from 'react';
import { showToast } from '@/components/overlays/feedback';
import { PageHeader } from '@/components/app/PageHeader';
import { IconLock } from '@/components/app/icons';
import { nudge } from '@/components/app/nudge';
import { useUser } from '@/lib/supabase/useUser';
import { MuscleMapFigures } from '@/components/app/MuscleMap';
import { replayEntrance } from '@/components/training/cardBody';
import { groupIntros } from '@/content/groups';
import type { DayLetter, Group } from '@/content/types';
import { daySummary, PROTOCOL, routineDay, routineSummary, weekSets } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useHydrated } from '@/lib/useHydrated';
import { DEFAULT_VIEW, useView } from '@/lib/view';
import { ExerciseInfoCard } from './ExerciseInfoCard';
import { RoutineLink, ShareButton } from './RoutineLink';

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
  const auth = useUser();
  const personal = useRoutine();
  const canEdit = auth.status === 'disabled' || auth.status === 'signed-in';
  const routine = canEdit ? personal : PROTOCOL;
  const [Editor, setEditor] = useState<typeof import('./DayEditor').default | null>(null);
  const [opening, setOpening] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditor(null);
    requestAnimationFrame(() => editButton.current?.focus());
  };
  const hydrated = useHydrated();
  const view = useView();
  const [picked, setPicked] = useState<{ group: Group; day: DayLetter } | null>(null);
  const shown = picked ?? (hydrated ? view : DEFAULT_VIEW);
  const dayId = `${shown.group}${shown.day}`;
  const day = routineDay(routine, dayId)!;
  const editingDay = !!Editor && canEdit && !day.readOnly;
  const intro = groupIntros[shown.group];
  const [openCard, setOpenCard] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // A newly shown day's cards play their entrance, as on Train.
  useEffect(() => {
    if (!hydrated || editingDay) return;
    const t = setTimeout(() => {
      if (list.current) replayEntrance(list.current);
    }, 40);
    return () => clearTimeout(t);
  }, [hydrated, dayId, editingDay]);

  const pick = (group: Group, letter: DayLetter) => {
    setEditor(null);
    setPicked({ group, day: letter });
    setOpenCard(null);
  };

  const edit = async () => {
    if (!canEdit) return nudge('routine');
    pick(shown.group, shown.day);
    setOpening(true);
    try {
      const { default: component } = await import('./DayEditor');
      setEditor(() => component);
    } catch {
      showToast('Connect to the internet to load the editor, then try again.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Program" title={routine === PROTOCOL ? <>The <span className="accent">6-Day</span> Split</> : <>Your <span className="accent">Routine</span></>}>
        {routine === PROTOCOL
          ? `${routine.days.reduce((sum, d) => sum + d.slots.length, 0)} exercises and ${weekSets(routine)} hard sets a week.`
          : <><span>{routineSummary(routine)}</span><br /></>}{' '}Pick a day to see its exercises. Tap a lift for cues and the science behind it.
      </PageHeader>
      <RoutineLink canEdit={canEdit} loading={auth.status === 'loading'} editing={editingDay} order={WEEK_ORDER} />
      <section id="routine" className="program-days" data-accent={shown.group} aria-label="The six training days">
        <MuscleMapFigures>
          <div className="group-tabs program-day-tabs">
            {WEEK_ORDER.map(({ group, day: letter }) => {
              const active = group === shown.group && letter === shown.day;
              const tab = routineDay(routine, group + letter)!;
              return (
                <button
                  key={group + letter}
                  type="button"
                  className={active ? 'group-tab active' : 'group-tab'}
                  data-tab-group={group}
                  data-day={letter}
                  aria-pressed={active}
                  disabled={editingDay || opening}
                  data-edited={tab.edited || tab.readOnly}
                  title={tab.edited || tab.readOnly ? 'Customised day' : undefined}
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
                {day.eyebrow} · {daySummary(day)}{!day.edited && <> · {intro.minutes} min</>}
              </p>
              {!day.edited && !editingDay && <p className="program-day-text" dangerouslySetInnerHTML={{ __html: day.subtitleHtml }} />}
              {day.readOnly ? <p className="program-day-text">Update the app to edit this day.</p> : !editingDay && (
                <button className="edit-day" ref={editButton} disabled={!hydrated || auth.status === 'loading' || opening}
                  title={canEdit ? undefined : 'Sign in to edit'} onClick={edit}>
                  {canEdit ? <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg> : <IconLock />}
                  {opening ? 'Opening…' : 'Edit day'}
                </button>
              )}
              {canEdit && hydrated && !editingDay && <ShareButton />}
            </div>
            {editingDay && Editor ? <Editor key={dayId} day={day} close={close} /> : <div className="exercise-list">
              {day.slots.map((slot) => (
                <ExerciseInfoCard
                  key={slot.key}
                  exercise={slot.ex}
                  expanded={openCard === slot.key}
                  onToggle={() => setOpenCard((open) => (open === slot.key ? null : slot.key))}
                />
              ))}
            </div>}
          </div>
        </MuscleMapFigures>
      </section>
    </>
  );
}
