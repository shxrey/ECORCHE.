'use client';

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { SignInLink } from '@/components/auth/SignInLink';
import { inWorkoutMode, subscribeWorkoutMode } from '@/components/training/workout';
import { FULL_ACCESS_PERKS, inviteWords, NUDGE_FINE_PRINT, nudgeWords, type InviteWords, type NudgeDetail, type NudgeWords } from '@/content/nudges';
import { NudgeGate, SHOW_MS, type NudgeKind } from '@/lib/app/nudges';
import { routineDay, type Routine } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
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
/** How often time on the page is counted towards the dialog. */
const TICK_MS = 1000;

/** "Push Day A" */
function dayName(routine: Routine, id: string): string {
  const day = routineDay(routine, id);
  return day ? `${day.title} ${day.letter}` : '';
}

function visitStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null; // blocked: the rules still hold for this page
  }
}

/** Sets ticked this week: all of them in this browser only, for a visitor without an account. */
const setsThisWeek = (routine: Routine) => weekProgress(trainingStore().getState().doneMap, routine).done;

/** Something else has the visitor's attention: another dialog, the phone menu, or a box they're typing in. */
function busy(): boolean {
  if (document.querySelector('dialog[open], .app-modal-overlay.open, .mobile-drawer.open')) return true;
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el instanceof HTMLElement && el.isContentEditable);
}

/**
 * The sign-in reminders for a visitor who isn't signed in:
 * - a small card that slides in when they use something full access makes
 *   better, says what it adds, and goes again by itself. Features ask for
 *   it with nudge() (./nudge.ts); finishing a session, the week or a
 *   workout is noticed here;
 * - once per visit, after a few minutes on the site, a dialog that invites
 *   them in (InviteDialog).
 * When either shows is up to src/lib/app/nudges.ts: a card comes back after
 * 10 to 15 more things done, never mid-workout, and never one straight
 * after another; the dialog waits for a quiet moment.
 *
 * On the long page, where visitors without an account train, and in the app
 * frame (Program and Learn, the app's open preview). Draws nothing for
 * signed-in lifters, or when accounts are off.
 */
export function AccountNudge() {
  const hydrated = useHydrated();
  const auth = useUser();
  const active = hydrated && auth.status === 'signed-out';
  const [card, setCard] = useState<Card | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [invite, setInvite] = useState<InviteWords | null>(null);
  const gate = useRef<NudgeGate | null>(null);
  const routine = useRoutine();
  // The routine as it is when something happens: the effect below runs once a visit.
  const routineNow = useRef(routine);
  useEffect(() => {
    routineNow.current = routine;
  });

  useEffect(() => {
    if (!active) return;
    const rules = (gate.current ??= new NudgeGate(visitStorage()));
    let nextId = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const show = (kind: NudgeKind, detail: NudgeDetail) => {
      // Never mid-workout: "Finish Workout" brings its own card.
      if ((kind !== 'routine' && inWorkoutMode()) || !rules.offer(kind)) return;
      setLeaving(false);
      setPaused(false);
      setCard({ id: ++nextId, kind, words: nudgeWords(kind, { ...detail, weekSets: setsThisWeek(routineNow.current) }) });
    };
    const stops = [onNudge(show)];

    // A tap that finishes a session, or the whole week.
    let before = weekProgress(trainingStore().getState().doneMap, routineNow.current);
    stops.push(
      trainingStore().subscribe(() => {
        const after = weekProgress(trainingStore().getState().doneMap, routineNow.current);
        const finished = (Object.keys(after.days) as TrainingDayId[]).filter((id) => after.days[id].complete && !before.days[id].complete);
        const weekDone = after.fraction >= 1 && before.fraction < 1;
        const tapped = after.done - before.done === 1;
        before = after;
        // A tap ticks one set, finishing one session at most: anything else is an import or a reset.
        if (!tapped || finished.length !== 1) return;
        if (weekDone) timers.push(setTimeout(() => show('week', { sets: after.total }), AFTER_CONFETTI_MS));
        else show('session', { day: dayName(routineNow.current, finished[0]), sets: after.days[finished[0]].total });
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

    // Time on the site with the page in view, towards the dialog. A sleeping
    // or throttled tab doesn't jump ahead: each tick counts a second at most.
    let last = Date.now();
    const clock = setInterval(() => {
      const t = Date.now();
      const passed = Math.min(t - last, TICK_MS);
      last = t;
      if (document.visibilityState !== 'visible') return;
      rules.viewed(passed);
      if (!rules.inviteDue || inWorkoutMode() || busy()) return;
      rules.invite();
      setInvite(inviteWords(setsThisWeek(routineNow.current)));
    }, TICK_MS);

    return () => {
      stops.forEach((stop) => stop());
      timers.forEach(clearTimeout);
      clearInterval(clock);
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
  const closeInvite = () => {
    gate.current?.inviteClosed();
    setInvite(null);
  };

  return (
    <>
      {/* Always there while it could speak, so screen readers read each card as it arrives. */}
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
      {invite ? <InviteDialog words={invite} onClose={closeInvite} /> : null}
    </>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * The dialog that invites a visitor in: what full access is, and the way to
 * it. The site's own dialog look (.app-modal). It takes the focus while it's
 * open (Tab stays inside), and ✕, "Maybe later", Escape or the dimmed
 * backdrop close it, giving the focus back.
 */
function InviteDialog({ words, onClose }: { words: InviteWords; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus();
    return () => before?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const stops = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };
  const onBackdrop = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="app-modal-overlay open invite-overlay" role="dialog" aria-modal="true" aria-labelledby="inviteTitle" aria-describedby="inviteBody" onClick={onBackdrop} onKeyDown={onKeyDown}>
      <div ref={box} className="app-modal invite-modal" tabIndex={-1}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="invite-eyebrow">
          <span className="dot" aria-hidden="true" />
          {words.eyebrow}
        </p>
        <h2 id="inviteTitle" className="invite-title">
          {words.title} <span className="accent">{words.accent}</span>
        </h2>
        <p id="inviteBody" className="invite-body">
          {words.body}
        </p>
        <ul className="auth-perks invite-perks">
          {FULL_ACCESS_PERKS.map((perk) => (
            <li key={perk.title}>
              <strong>{perk.title}</strong> {perk.text}
            </li>
          ))}
        </ul>
        <div className="invite-actions">
          <SignInLink className="nudge-cta invite-cta">{words.cta}</SignInLink>
          <button type="button" className="nudge-later" onClick={onClose}>
            {words.later}
          </button>
        </div>
        <p className="invite-fine">{words.fine}</p>
      </div>
    </div>
  );
}
