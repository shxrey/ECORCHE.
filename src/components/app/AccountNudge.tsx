'use client';

import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { SignInLink } from '@/components/auth/SignInLink';
import { inWorkoutMode, subscribeWorkoutMode } from '@/components/training/workout';
import { NUDGE_FINE_PRINT, nudgeWords, type NudgeDetail, type NudgeWords } from '@/content/nudges';
import { days } from '@/content/program';
import { NudgeGate, SHOW_MS, type NudgeKind } from '@/lib/app/nudges';
import { useUser } from '@/lib/supabase/useUser';
import { trainingStore } from '@/lib/training/client';
import { weekProgress, type TrainingDayId } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { onNudge } from './nudge';

interface Card {
  id: number;
  kind: NudgeKind;
  words: NudgeWords;
}

/** How long the card takes to fade out (the .nudge.leaving animation). */
const LEAVE_MS = 300;
/** A finished week sets off the confetti first; its card comes after. */
const AFTER_CONFETTI_MS = 2600;

const DAY_NAMES: Readonly<Record<string, string>> = Object.fromEntries(days.map((day) => [day.id, `${day.title} ${day.letter}`]));

function visitStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null; // blocked: the rules still hold for this page
  }
}

/**
 * The sign-in reminder: a small card that slides in when a visitor who
 * isn't signed in uses something an account makes better, says what
 * signing in adds, and goes again by itself. Features ask for it with
 * nudge() (./nudge.ts); finishing a session, the week or a workout is
 * noticed here. When one shows is up to src/lib/app/nudges.ts: each kind
 * once per visit, never mid-workout, and never one after another.
 *
 * On the long page, where visitors without an account train (the app
 * pages need one). Draws nothing for signed-in lifters, or when accounts
 * are off.
 */
export function AccountNudge() {
  const hydrated = useHydrated();
  const auth = useUser();
  const active = hydrated && auth.status === 'signed-out';
  const [card, setCard] = useState<Card | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const gate = useRef<NudgeGate | null>(null);

  useEffect(() => {
    if (!active) return;
    const rules = (gate.current ??= new NudgeGate(visitStorage()));
    let nextId = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const show = (kind: NudgeKind, detail: NudgeDetail) => {
      // Never mid-workout: "Finish Workout" brings its own card.
      if (inWorkoutMode() || !rules.offer(kind)) return;
      setLeaving(false);
      setPaused(false);
      setCard({ id: ++nextId, kind, words: nudgeWords(kind, detail) });
    };
    const stops = [onNudge(show)];

    // A tap that finishes a session, or the whole week.
    let before = weekProgress(trainingStore().getState().doneMap);
    stops.push(
      trainingStore().subscribe(() => {
        const after = weekProgress(trainingStore().getState().doneMap);
        const finished = (Object.keys(after.days) as TrainingDayId[]).filter((id) => after.days[id].complete && !before.days[id].complete);
        const weekDone = after.fraction >= 1 && before.fraction < 1;
        const tapped = after.done - before.done === 1;
        before = after;
        // A tap ticks one set, finishing one session at most: anything else is an import or a reset.
        if (!tapped || finished.length !== 1) return;
        if (weekDone) timers.push(setTimeout(() => show('week', { sets: after.total }), AFTER_CONFETTI_MS));
        else show('session', { day: DAY_NAMES[finished[0]], sets: after.days[finished[0]].total });
      }),
    );

    // Workout Mode: a card on screen goes when it starts; ending it with sets ticked is a finished workout.
    let training = inWorkoutMode();
    let ticksAtStart = 0;
    stops.push(
      subscribeWorkoutMode(() => {
        const now = inWorkoutMode();
        if (now === training) return;
        training = now;
        const ticks = Object.keys(trainingStore().getState().doneMap).length;
        if (now) {
          ticksAtStart = ticks;
          if (rules.showing) {
            rules.closed();
            setLeaving(true);
          }
        } else if (ticks > ticksAtStart) {
          show('workout', { sets: ticks - ticksAtStart });
        }
      }),
    );

    return () => {
      stops.forEach((stop) => stop());
      timers.forEach(clearTimeout);
    };
  }, [active]);

  // Left alone, the card goes after SHOW_MS; pointing at it or tabbing into it holds the clock.
  const clock = useRef({ id: -1, left: SHOW_MS });
  useEffect(() => {
    if (!card || leaving || paused) return;
    if (clock.current.id !== card.id) clock.current = { id: card.id, left: SHOW_MS };
    const own = clock.current;
    const started = Date.now();
    const timer = setTimeout(() => {
      gate.current?.closed();
      setLeaving(true);
    }, own.left);
    return () => {
      clearTimeout(timer);
      own.left = Math.max(0, own.left - (Date.now() - started));
    };
  }, [card, leaving, paused]);

  // Fading out, then gone.
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => {
      setCard(null);
      setLeaving(false);
    }, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  if (!active) return null;

  const notNow = () => {
    gate.current?.dismissed();
    setLeaving(true);
  };
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
  };

  return (
    // Always there while it could speak, so screen readers read each card as it arrives.
    <div className="nudge-region" aria-live="polite">
      {card ? (
        <aside
          key={card.id}
          className={leaving ? 'nudge leaving' : 'nudge'}
          data-kind={card.kind}
          data-paused={paused ? '' : undefined}
          aria-label="Sign-in reminder"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={onBlur}
        >
          <p className="nudge-eyebrow">
            <span className="dot" aria-hidden="true" />
            {card.words.eyebrow}
          </p>
          <p className="nudge-title">{card.words.title}</p>
          <p className="nudge-body">{card.words.body}</p>
          <div className="nudge-actions">
            <SignInLink className="nudge-cta">{card.words.cta}</SignInLink>
            <button type="button" className="nudge-later" onClick={notNow}>
              Not now
            </button>
            <span className="nudge-fine">{NUDGE_FINE_PRINT}</span>
          </div>
          <span className="nudge-timer" aria-hidden="true" style={{ animationDuration: `${SHOW_MS}ms` }} />
        </aside>
      ) : null}
    </div>
  );
}
