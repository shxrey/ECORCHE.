'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { DayLetter, Group } from '@/content/types';
import { PROTOCOL, routineSummary } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useTraining } from '@/lib/training/client';
import { trainingWeekBanner, weekProgress, type TrainingDayId } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { useView, viewStore } from '@/lib/view';
import { scrollBehavior } from './cardBody';
import { fireConfetti } from './confetti';

/** The six day cards, in the weekly order (Legs A → Push A → Pull A → Legs B → Push B → Pull B). */
const DAY_CARDS: { id: TrainingDayId; group: Group; letter: DayLetter; session: string; name: string; color: string }[] = [
  { id: 'legsA', group: 'legs', letter: 'A', session: '01', name: 'Leg Day A', color: 'var(--frost)' },
  { id: 'pushA', group: 'push', letter: 'A', session: '02', name: 'Push Day A', color: 'var(--flame)' },
  { id: 'pullA', group: 'pull', letter: 'A', session: '03', name: 'Pull Day A', color: 'var(--moss)' },
  { id: 'legsB', group: 'legs', letter: 'B', session: '04', name: 'Leg Day B', color: 'var(--frost)' },
  { id: 'pushB', group: 'push', letter: 'B', session: '05', name: 'Push Day B', color: 'var(--flame)' },
  { id: 'pullB', group: 'pull', letter: 'B', session: '06', name: 'Pull Day B', color: 'var(--moss)' },
];

/**
 * A card per training day with how far it has got this week ("12/21
 * sets"), the shown day marked. Tapping one calls `onPick`. The long page's
 * tracker markup, so the original styles apply.
 */
export function SessionCards({ onPick }: { onPick: (group: Group, day: DayLetter) => void }) {
  const hydrated = useHydrated();
  const view = useView();
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const progress = useMemo(() => weekProgress(doneMap, routine), [doneMap, routine]);

  return (
    <div className="tracker-week-grid" id="trackerWeekGrid">
      {DAY_CARDS.map((card) => {
        const day = progress.days[card.id];
        const cap = card.id.charAt(0).toUpperCase() + card.id.slice(1);
        const classes = ['tracker-day-card'];
        if (day.complete) classes.push('complete');
        if (hydrated && view.group === card.group && view.day === card.letter) classes.push('active-day');
        return (
          <button key={card.id} className={classes.join(' ')} data-jump={card.group} data-day={card.letter} onClick={() => onPick(card.group, card.letter)}>
            <div className="tracker-day-label">
              <span>Session {card.session}</span>
              <span className="dot" style={{ background: card.color }} />
            </div>
            <div className="tracker-day-name">{card.name}</div>
            <div className="tracker-day-bar">
              <div
                className="tracker-day-bar-fill"
                id={`bar${cap}`}
                style={{ transform: `scaleX(${(Math.min(day.done / day.total, 1) * 100) / 100})`, background: card.color }}
              />
            </div>
            <div className="tracker-day-count" id={`count${cap}`}>
              {day.done}/{day.total} sets
            </div>
          </button>
        );
      })}
    </div>
  );
}

/** Confetti once per visit: coming back to Train in a finished week doesn't set it off again. */
let celebrated = false;

/**
 * The top of Train: which training week it is (week 6 is the deload), and
 * the six sessions in a row (a strip that scrolls sideways on a phone).
 * Tapping a session shows it below. Finishing the whole week sets off the
 * confetti.
 */
export function SessionStrip() {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const fraction = useMemo(() => weekProgress(doneMap, routine).fraction, [doneMap, routine]);
  const view = useView();
  const strip = useRef<HTMLElement>(null);

  // On a phone the strip shows two or three sessions at a time: bring the shown one into it
  // (Train may open on Pull B), sideways only, so the page itself never jumps.
  useEffect(() => {
    if (!hydrated) return;
    const grid = strip.current?.querySelector<HTMLElement>('.tracker-week-grid');
    const card = grid?.querySelector<HTMLElement>('.active-day');
    if (!grid || !card) return;
    const box = grid.getBoundingClientRect();
    const at = card.getBoundingClientRect();
    const by = at.left < box.left ? at.left - box.left - 8 : at.right > box.right ? at.right - box.right + 8 : 0;
    if (by) grid.scrollBy({ left: by, behavior: scrollBehavior() });
  }, [hydrated, view.group, view.day]);

  useEffect(() => {
    if (!hydrated) return;
    if (fraction < 1) {
      celebrated = false;
      return;
    }
    if (celebrated) return;
    celebrated = true;
    fireConfetti();
  }, [hydrated, fraction]);

  return (
    <section ref={strip} className="session-strip" id="sessions" aria-label="This week's sessions">
      <TrainingWeekBanner />
      {routine !== PROTOCOL && <p className="routine-summary">{routineSummary(routine)}</p>}
      <SessionCards onPick={(group, day) => viewStore.show(group, day)} />
    </section>
  );
}

/**
 * "Week 2 of 6", or the deload warning in week 6 (Train and Week). Filled in
 * once the page is live. Each page gives it its own id: Next.js keeps a page
 * the lifter just left in the document (hidden), so both can be there at once.
 */
export function TrainingWeekBanner({ id = 'mesocycleBanner' }: { id?: string }) {
  const hydrated = useHydrated();
  const week = useTraining((s) => s.prefs.mesocycleWeek);
  const banner = trainingWeekBanner(week);
  return (
    <div className={hydrated && banner.deload ? 'mesocycle-banner deload' : 'mesocycle-banner'} id={id}>
      {hydrated ? banner.text : null}
    </div>
  );
}
