'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { TrainSwap } from './TrainSwap';
import { reveal } from '@/components/shell/reveal';
import { nudge } from '@/components/app/nudge';
import { announce } from '@/components/overlays/feedback';
import { DetailBlockView, MetaPill } from './ExerciseDetails';
import { displayName } from '@/content/names';
import type { RoutineDay, RoutineSlot } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { trainingStore, useTraining } from '@/lib/training/client';
import { nextSet } from '@/lib/training/next';
import { restSeconds } from '@/lib/training/prescription';
import { setKey } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { openFormScience } from './FormSciencePanel';
import { AppLogPanel, LastLogged, LogPanel } from './LogPanel';
import { useExerciseLog } from './useExerciseLog';
import { animateBody, revealInWindow } from './cardBody';
import { inWorkoutMode, startRest } from './workout';

/**
 * How a card works:
 * - 'original', the long page: the original site's card. The exercise's
 *   cues and research open first, the session log under them; a set button
 *   ticks the set and saves whatever its boxes hold.
 * - 'app', Train (step 2 of the redesign): the boxes come first, each set's
 *   row with its own ✓; a tap saves the row and ticks the set (C1), but with
 *   nothing typed it puts the cursor in the weight box instead (a second tap
 *   ticks it without numbers). The cues and research are a tap away in
 *   "Form & science" (C6). Finishing the open exercise opens the next (C3),
 *   and the rest timer it starts knows what's next (C4).
 */
export type CardFlow = 'original' | 'app';

/**
 * One exercise in the rebuilt training core: tap the header (or Enter / Space)
 * to open it, tap a set button to tick or untick that set (ticking also saves
 * that set's boxes, and with Auto-Rest on starts the rest timer). Once the
 * page is live it gets its session log ("Last:" in the header, the log panel
 * in the body) and the "Next:" line Workout Mode shows. A card whose sets are
 * all ticked is marked complete; in Workout Mode it then closes itself (on
 * Train, the next exercise opens instead). The original flow keeps the
 * original page's markup.
 *
 * A card is one slot of the day: its ticks and its ids on the page are the
 * slot's, and what's logged is the exercise's (`ex.key`), so the history
 * stays with the exercise wherever it's done.
 */
export function TrainingExerciseCard({
  slot,
  day,
  nextName,
  expanded,
  onToggle,
  onClose,
  flow = 'original',
  onOpen,
  onFinished,
}: {
  slot: RoutineSlot;
  day: RoutineDay;
  /** The exercise after this one in the day, or null for the last. */
  nextName: string | null;
  expanded: boolean;
  onToggle: () => void;
  onClose: () => void;
  flow?: CardFlow;
  /** Train: opens this card (and closes any other). */
  onOpen?: () => void;
  /** Train: the open exercise's last set was just ticked (`idx`). */
  onFinished?: (slot: string, idx: string) => void;
}) {
  const ex = slot.ex;
  const routine = useRoutine();
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const card = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const done = ex.setDots.map((dot) => hydrated && !!doneMap[setKey(slot.key, dot.idx)]);
  const complete = done.length > 0 && done.every(Boolean);
  const name = displayName(ex);
  const log = useExerciseLog(ex);
  const app = flow === 'app';

  // Train: the set whose ✓ was tapped with nothing typed (its weight box got the cursor). Forgotten when the card closes.
  const [armed, setArmed] = useState<string | null>(null);
  if (armed !== null && !expanded) setArmed(null);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      // A swap remounts the card with fresh log inputs in the same open slot.
      if (app && card.current) {
        if (expanded && body.current) {
          card.current.dataset.revealed = '';
          body.current.style.maxHeight = 'none';
          card.current.querySelector<HTMLElement>('.train-swap')?.focus({ preventScroll: true });
          revealInWindow(card.current.querySelector('.exercise-header'));
        } else reveal.watch(card.current);
      }
      return;
    }
    if (card.current && body.current && inner.current) animateBody(card.current, body.current, inner.current, expanded);
  }, [expanded, app]);

  // "Squats complete." for screen readers, when a tap finishes the exercise.
  const tapped = useRef(false);
  const wasComplete = useRef(complete);
  useEffect(() => {
    if (complete && !wasComplete.current && tapped.current) announce(`${name} complete.`);
    wasComplete.current = complete;
    tapped.current = false;
  }, [complete, name]);

  /** Train, a set with nothing typed: the cursor goes to its weight box (opening the card first), and a second tap ticks it. */
  const askForNumbers = (idx: string) => {
    setArmed(idx);
    if (!expanded) onOpen?.();
    const box = card.current?.querySelector<HTMLInputElement>(`.log-weight[data-set="${idx}"]`);
    // Right here in the tap, so a phone brings up its keyboard; the page scrolls once the card has opened.
    box?.focus({ preventScroll: true });
    requestAnimationFrame(() => revealInWindow(box?.closest('.set-log-row')));
  };

  const tick = (idx: string) => {
    if (app && !trainingStore().getState().doneMap[setKey(slot.key, idx)] && armed !== idx) {
      const row = log.rows.find((r) => r.idx === idx);
      if (row && !row.weight && !row.reps && !row.rir) return askForNumbers(idx);
    }
    if (armed !== null) setArmed(null);
    tapped.current = true;
    const nowDone = trainingStore().toggleSet(day, slot.key, idx);
    if (!nowDone) return; // unticking never erases what was logged
    if (navigator.vibrate) navigator.vibrate(50);
    nudge('log', { exercise: name, set: ex.setDots.findIndex((dot) => dot.idx === idx) + 1 });
    // A ticked set was done: save what its boxes hold (only this set).
    log.commit(idx, { whenEdited: false });
    const state = trainingStore().getState();
    const finished = ex.setDots.every((dot) => state.doneMap[setKey(slot.key, dot.idx)]);
    if (app) {
      // The open exercise is finished: the next one opens (TrainingDay).
      if (finished && expanded) onFinished?.(slot.key, idx);
    } else if (inWorkoutMode() && finished) {
      // In Workout Mode a finished exercise folds away, so the next one is what stands out.
      setTimeout(onClose, 450);
    }
    if (state.prefs.autoRest) startRest(restSeconds(ex.reps), routine, app ? { dayId: day.id, slot: slot.key, idx } : null);
    if (app && !finished && expanded) keepInView(idx);
  };

  /** Train: once the rest timer is docked, the set to do next stays above it. */
  const keepInView = (idx: string) => {
    const next = nextSet(day, trainingStore().getState().doneMap, { slot: slot.key, idx });
    if (next?.slot !== slot.key) return;
    requestAnimationFrame(() => revealInWindow(card.current?.querySelector(`[data-set-row="${next.idx}"]`)));
  };

  const onHeaderClick = (e: MouseEvent) => {
    if ((e.target as Element).closest('.set-tracker')) return;
    onToggle();
  };
  const onToggleKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      onToggle();
    }
  };
  // A tap anywhere on the header opens the card. For a keyboard and a screen
  // reader, once the page is live, the chevron is the button: the header holds
  // the set buttons, and a button mustn't hold other buttons. (The server HTML
  // keeps the original page's header button, which verify:legacy checks.)
  const headerAsButton = hydrated ? {} : { role: 'button', tabIndex: 0, 'aria-expanded': expanded };
  const chevronAsButton = hydrated ? { role: 'button', tabIndex: 0, 'aria-expanded': expanded, 'aria-label': `Details of ${name}`, onKeyDown: onToggleKey } : {};

  const classes = ['exercise-card', 'reveal'];
  if (expanded) classes.push('expanded');
  if (complete) classes.push('kiosk-complete', 'exercise-complete');
  const pillClass = ex.pillVariant ? `meta-pill ${ex.pillVariant}` : 'meta-pill';

  return (
    <div ref={card} className={classes.join(' ')} data-exercise={slot.key}>
      <div className="exercise-header" onClick={onHeaderClick} {...headerAsButton}>
        <div className="exercise-number">{ex.number}</div>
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
          {hydrated ? <LastLogged slot={slot.key} log={log} /> : null}
        </div>
        <div className="exercise-meta">
          <MetaPill className={pillClass} label="Sets" value={ex.sets} />
          <MetaPill className={pillClass} label="Reps" value={ex.reps} />
          <MetaPill className={pillClass} label="RIR" value={ex.rir} />
        </div>
        <div className="set-tracker" onClick={(e) => e.stopPropagation()}>
          {ex.setDots.map((dot, i) => (
            <button
              key={dot.idx}
              type="button"
              className={done[i] ? 'set-dot done' : 'set-dot'}
              onClick={() => tick(dot.idx)}
              data-set-idx={dot.idx}
              aria-label={hydrated ? `${name}, set ${dot.idx}` : undefined}
              aria-pressed={hydrated ? done[i] : undefined}
            >
              {dot.label}
            </button>
          ))}
        </div>
        <div className="expand-icon" {...chevronAsButton}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>
      <div ref={body} className="exercise-body">
        <div ref={inner} className="exercise-body-inner">
          {app ? (
            hydrated ? (
              <AppLogPanel slot={slot.key} ex={ex} name={name} log={log} done={done} armed={armed} onTick={tick} onScience={() => openFormScience(ex)}
                swap={expanded && <TrainSwap day={day} slot={slot} />} />
            ) : null
          ) : (
            <>
              <div className="body-grid">
                {ex.blocks.map((block, i) => (
                  <DetailBlockView key={i} block={block} />
                ))}
              </div>
              {hydrated ? <LogPanel slot={slot.key} name={name} log={log} /> : null}
            </>
          )}
          {hydrated ? (
            <div className="next-up-teaser" id={`nextUp-${slot.key}`}>
              {nextName ? `Next: ${nextName}` : 'Last exercise of the day — finish strong.'}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
