'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { askToConfirm, showToast } from '@/components/overlays/feedback';
import { displayName } from '@/content/names';
import { daySummary, type RoutineDay, type RoutineSlot } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { trainingStore, useTraining } from '@/lib/training/client';
import { subscribeOpenRequest, takeOpenRequest } from '@/lib/training/jump';
import { nextSet } from '@/lib/training/next';
import { dayProgress, setKey } from '@/lib/training/progress';
import type { DoneMap } from '@/lib/training/types';
import { useHydrated } from '@/lib/useHydrated';
import { useView } from '@/lib/view';
import { replayEntrance, scrollBehavior } from './cardBody';
import { FormSciencePanel } from './FormSciencePanel';
import { TrainingExerciseCard, type CardFlow } from './TrainingExerciseCard';
import { inWorkoutMode, subscribeWorkoutMode, toggleWorkoutMode, useWorkoutMode } from './workout';

const RING_CIRCUMFERENCE = 2 * Math.PI * 24;

/** Every set of the slot is ticked. */
const finished = (slot: RoutineSlot | undefined, done: DoneMap) => !!slot && slot.ex.setDots.every((dot) => done[setKey(slot.key, dot.idx)]);

/**
 * All six training days of the routine, one shown at a time (the view
 * store's), in the rebuilt training core. The long page has the original's
 * cards; Train (`flow="app"`) has the faster ones, with one "Form & science"
 * panel for them all (TrainingExerciseCard).
 */
export function TrainingWorkout({ flow = 'original' }: { flow?: CardFlow }) {
  const routine = useRoutine();
  const workout = (
    <div id="workout">
      {routine.days.map((day) => (
        <TrainingDay key={day.id} day={day} flow={flow} />
      ))}
    </div>
  );
  return flow === 'app' ? (
    <>
      {workout}
      <FormSciencePanel />
    </>
  ) : (
    workout
  );
}

/**
 * Scrolls so `to`'s header sits just under the pinned session bar, as it
 * will be once `from` (the exercise just finished) has folded away: if
 * `from` is above it, `to` moves up by `from`'s open body.
 */
function scrollToCard(root: HTMLElement, from: string, to: string) {
  const fromCard = root.querySelector<HTMLElement>(`[data-exercise="${from}"]`);
  const toCard = root.querySelector<HTMLElement>(`[data-exercise="${to}"]`);
  if (!toCard) return;
  const above = !!fromCard && !!(fromCard.compareDocumentPosition(toCard) & Node.DOCUMENT_POSITION_FOLLOWING);
  const shift = above ? (fromCard.querySelector('.exercise-body')?.getBoundingClientRect().height ?? 0) : 0;
  const bar = document.getElementById('sessionMinibar')?.getBoundingClientRect().height ?? 0;
  window.scrollTo({ top: toCard.getBoundingClientRect().top + window.scrollY - shift - bar - 12, behavior: scrollBehavior() });
}

/**
 * One training day: header, progress ring, Reset Day (asks first, then
 * offers Undo), Start / Finish Workout, and its exercise cards, one open at a
 * time. Same markup as the original page; it shows the server's Legs A until
 * the page is live. On Train, finishing the open exercise opens the next one
 * with a set to do (C3 in the redesign review), or folds it away at the end.
 */
function TrainingDay({ day, flow }: { day: RoutineDay; flow: CardFlow }) {
  const hydrated = useHydrated();
  const view = useView();
  const shown = hydrated ? `${view.group}${view.day}` === day.id : day.active;
  const doneMap = useTraining((s) => s.doneMap);
  const progress = useMemo(() => dayProgress(doneMap, day), [doneMap, day]);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const workoutMode = useWorkoutMode();
  const root = useRef<HTMLDivElement>(null);
  const cap = day.id.charAt(0).toUpperCase() + day.id.slice(1); // "pushA" -> "PushA"
  const label = `${day.title} ${day.letter}`;

  // When the day is shown (on load too), its headings and cards play their entrance again.
  useEffect(() => {
    if (!hydrated || !shown) return;
    const t = setTimeout(() => {
      if (root.current) replayEntrance(root.current);
    }, 40);
    return () => clearTimeout(t);
  }, [hydrated, shown]);

  // Starting Workout Mode folds away an open exercise that's already finished.
  useEffect(
    () =>
      subscribeWorkoutMode(() => {
        if (!inWorkoutMode()) return;
        const done = trainingStore().getState().doneMap;
        setOpenCard((open) => (open && finished(day.slots.find((s) => s.key === open), done) ? null : open));
      }),
    [day],
  );

  // Train: a link to one of this day's exercises ("/train#push-a3", from Week) opens it and brings it into view.
  useEffect(() => {
    if (flow !== 'app' || !hydrated || !shown) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const take = () => {
      const key = takeOpenRequest(day.slots.map((slot) => slot.key));
      if (!key) return;
      setOpenCard(key);
      clearTimeout(timer);
      // after the day is drawn and its entrance has started, so the card is where it'll stay
      timer = setTimeout(() => {
        if (root.current) scrollToCard(root.current, key, key);
      }, 120);
    };
    take();
    const stop = subscribeOpenRequest(take);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [flow, hydrated, shown, day]);

  // Train: a moment after the open exercise's last tick (long enough to see it land), on to the next.
  const openRef = useRef(openCard);
  useEffect(() => {
    openRef.current = openCard;
  });
  const moveOn = (slot: string, idx: string) =>
    setTimeout(() => {
      const done = trainingStore().getState().doneMap;
      // Unticked again, or another card opened, meanwhile: leave it.
      if (openRef.current !== slot || !finished(day.slots.find((s) => s.key === slot), done)) return;
      const next = nextSet(day, done, { slot, idx })?.slot ?? null;
      if (next && root.current) scrollToCard(root.current, slot, next);
      setOpenCard(next);
    }, 450);

  const resetDay = () =>
    askToConfirm('Reset all logged sets for this day? This can be undone for a few seconds after.', () => {
      const undo = trainingStore().resetDay(day);
      showToast(`Reset ${label}.`, undo);
    });

  return (
    <div ref={root} className={shown ? 'day-content active' : 'day-content'} id={day.id}>
      <section className="section" id={day.sectionId}>
        <div className="section-eyebrow reveal">{day.eyebrow}</div>
        <h2 className="section-title reveal">
          {day.title} <span className="accent">{day.letter}</span>
        </h2>
        {day.edited ? (
          <p className="section-subtitle reveal">{daySummary(day)}</p>
        ) : <p className="section-subtitle reveal" dangerouslySetInnerHTML={{ __html: day.subtitleHtml }} />}

        <div className="progress-bar-wrap reveal">
          <div className="progress-ring">
            <svg viewBox="0 0 58 58">
              <circle className="progress-ring-bg" cx="29" cy="29" r="24" />
              <circle
                className="progress-ring-fill"
                id={`ring${cap}`}
                cx="29"
                cy="29"
                r="24"
                strokeDasharray="150.8"
                strokeDashoffset="150.8"
                style={hydrated ? { strokeDashoffset: RING_CIRCUMFERENCE * (1 - Math.min(progress.done / progress.total, 1)) } : undefined}
              />
            </svg>
            <div className="progress-ring-text" id={`ringText${cap}`}>
              {progress.done}/{progress.total}
            </div>
          </div>
          <div className="progress-info">
            <h5>{day.progressHeading}</h5>
            <p>{day.progressHint}</p>
          </div>
          <button className="reset-btn" onClick={resetDay}>
            {day.resetLabel}
          </button>
          {hydrated ? (
            <button type="button" className="progress-kiosk-btn" onClick={toggleWorkoutMode}>
              {workoutMode ? 'Finish Workout' : 'Start Workout'}
            </button>
          ) : null}
        </div>

        <div className="exercise-list">
          {day.slots.map((slot, i) => {
            const key = slot.key;
            const next = day.slots[i + 1];
            return (
              <TrainingExerciseCard
                key={key + ':' + slot.ex.key}
                slot={slot}
                day={day}
                nextName={next ? displayName(next.ex) : null}
                expanded={openCard === key}
                onToggle={() => setOpenCard((open) => (open === key ? null : key))}
                onClose={() => setOpenCard((open) => (open === key ? null : open))}
                flow={flow}
                onOpen={() => setOpenCard(key)}
                onFinished={moveOn}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
