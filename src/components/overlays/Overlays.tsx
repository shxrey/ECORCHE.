'use client';

import Link from 'next/link';
import { useEffect, type MouseEvent } from 'react';
import { closeHistory, useHistoryOpen } from '@/components/training/dataTools';
import { RestDock } from '@/components/training/RestDock';
import { adjustRest, finishWorkoutMode, formatClock, hideRest, inWorkoutMode, stopTempo, TEMPO_PHASES, useRest, useTempo } from '@/components/training/workout';
import { useToday, useTraining } from '@/lib/training/client';
import { fromDateKey } from '@/lib/training/dates';
import { recentDays, weeklySetCounts } from '@/lib/training/progress';
import { answerConfirm, closeQuickReference, dismissToast, openQuickReference, useAnnouncement, useConfirmation, useQuickReference, useToasts } from './feedback';

const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0,0,0,0)',
  whiteSpace: 'nowrap',
  border: '0',
} as const;

const STANDARDS_LINK_STYLE = { display: 'inline-block', marginTop: '8px', color: 'var(--accent-bright)', fontSize: '13px', fontWeight: '600' } as const;

/** Closes a dialog when its dimmed backdrop (not the box) is clicked. */
const onBackdrop = (close: () => void) => (e: MouseEvent) => {
  if (e.target === e.currentTarget) close();
};

const CloseIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/**
 * Everything that floats over the page, in the original order: rest timer,
 * tempo pacer, toasts, the screen-reader announcer, the "?" quick reference,
 * session history and the "Are you sure?" dialog.
 *
 * The app pages draw it once, in their shared frame, so the rest timer and
 * the tempo pacer stay up while the lifter switches pages. There the quick
 * reference's "full Standards" link goes to Program (`standardsHref`);
 * on the long page it scrolls to the section below. On the app pages the
 * rest timer is the docked bar that says what's next (`restDock`,
 * RestDock); on the long page it's the original's floating pill.
 */
export function Overlays({ standardsHref = '#standards', restDock = false }: { standardsHref?: string; restDock?: boolean }) {
  const toasts = useToasts();
  const announcement = useAnnouncement();
  const confirmation = useConfirmation();
  const rest = useRest();
  const tempo = useTempo();
  const phase = TEMPO_PHASES[tempo.phase];
  const helpOpen = useQuickReference();

  // Escape closes whichever dialog is open (for "Are you sure?" that means
  // no); with none open, it leaves Workout Mode.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.getElementById('mobileDrawer')?.classList.contains('open')) return; // the menu closes itself
      if (document.querySelector('.app-modal-overlay.open')) {
        closeQuickReference();
        closeHistory();
        answerConfirm(false);
        return;
      }
      if (document.querySelector('dialog[open]')) return; // a <dialog> (Train's "Form & science") closes itself
      if (inWorkoutMode()) finishWorkoutMode();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);


  return (
    <>
      {restDock ? (
        <RestDock />
      ) : (
        <div className={['rest-timer', rest.visible && 'visible', rest.done && 'done'].filter(Boolean).join(' ')} id="restTimer">
          <div>
            <div className="rt-time" id="rtTime">
              {formatClock(rest.remaining)}
            </div>
            <div className="rt-label">Rest</div>
          </div>
          <button className="rt-btn" onClick={() => adjustRest(-15)} aria-label="Subtract 15 seconds">
            −15
          </button>
          <button className="rt-btn" onClick={() => adjustRest(15)} aria-label="Add 15 seconds">
            +15
          </button>
          <button className="rt-close" onClick={hideRest} aria-label="Dismiss timer">
            <CloseIcon size={14} />
          </button>
        </div>
      )}

      <div className={tempo.active ? `rest-timer tempo-pacer visible phase-${phase.key}` : 'rest-timer tempo-pacer'} id="tempoPacer">
        <div>
          <div className="rt-time" id="tpPhaseLabel">
            {phase.label}
          </div>
          <div className="rt-label" id="tpPhaseSeconds">
            {phase.seconds}
          </div>
        </div>
        <button className="rt-close" onClick={stopTempo} aria-label="Stop tempo pacer">
          <CloseIcon size={14} />
        </button>
      </div>

      <div className="toast-stack" id="toastStack">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast">
            <span>{toast.message}</span>
            {toast.undo ? (
              <button
                onClick={() => {
                  dismissToast(toast.id);
                  toast.undo!();
                }}
              >
                Undo
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {/* Milestones only (an exercise completed, a PR), not every tap. */}
      <div id="a11yLiveRegion" aria-live="polite" role="status" style={VISUALLY_HIDDEN}>
        {announcement}
      </div>

      <button className="standards-fab" id="standardsFab" onClick={openQuickReference} aria-label="Quick reference: rest, RIR and deload standards">
        ?
      </button>

      <div
        className={helpOpen ? 'app-modal-overlay open' : 'app-modal-overlay'}
        id="standardsModalOverlay"
        role="dialog"
        aria-modal="true"
        aria-label="Programming standards quick reference"
        onClick={onBackdrop(closeQuickReference)}
      >
        <div className="app-modal">
          <button className="modal-close" onClick={closeQuickReference} aria-label="Close">
            <CloseIcon size={16} />
          </button>
          <h3>Quick Reference</h3>
          <div className="modal-standard-row">
            <h4>Rest Periods</h4>
            <p>
              Heavy compounds &amp; singles: <strong style={{ color: 'var(--ink)' }}>2–3 min</strong>. Standard isolation: <strong style={{ color: 'var(--ink)' }}>60–90 sec</strong>. Superset pairs: <strong style={{ color: 'var(--ink)' }}>15–20 sec</strong> between A→B, then 90 sec after the pair.
            </p>
          </div>
          <div className="modal-standard-row">
            <h4>RIR (Reps in Reserve)</h4>
            <p>0-1 RIR = pushing right up to the wall. 1-2 RIR = one clean rep left in the tank. FAILURE = absolute, 0 RIR, technical form breaks next rep.</p>
          </div>
          <div className="modal-standard-row">
            <h4>Double Progression</h4>
            <p>Hit the top of the rep range at your target RIR on every set → add weight next session. Fall below the bottom of the range → hold the load and rebuild reps first.</p>
          </div>
          <div className="modal-standard-row">
            <h4>Deload — Every 6th Week</h4>
            <p>Cut volume ~60% (drop 1-2 sets/exercise), stay 3+ RIR, skip all FAILURE/PEAK sets.</p>
          </div>
          {standardsHref.startsWith('/') ? (
            // Between app pages: a client-side move, so the timers keep running.
            <Link href={standardsHref} onClick={closeQuickReference} style={STANDARDS_LINK_STYLE}>
              Jump to full Standards section →
            </Link>
          ) : (
            <a href={standardsHref} onClick={closeQuickReference} style={STANDARDS_LINK_STYLE}>
              Jump to full Standards section →
            </a>
          )}
        </div>
      </div>

      <HistoryDialog />

      <div
        className={confirmation.open ? 'app-modal-overlay open' : 'app-modal-overlay'}
        id="confirmModalOverlay"
        role="dialog"
        aria-modal="true"
        aria-label="Confirm action"
        onClick={onBackdrop(() => answerConfirm(false))}
      >
        <div className="app-modal confirm-modal">
          <button className="modal-close" onClick={() => answerConfirm(false)} aria-label="Cancel">
            <CloseIcon size={16} />
          </button>
          <h3>Are you sure?</h3>
          <p id="confirmModalMessage">{confirmation.message}</p>
          <div className="confirm-modal-actions">
            <button className="reset-btn" onClick={() => answerConfirm(false)}>
              Cancel
            </button>
            <button className="reset-btn confirm-danger-btn" onClick={() => answerConfirm(true)}>
              Confirm
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * "Session History": sets ticked this week and last week (weeks run Monday to
 * Sunday), and a bar per day for the last 14 days. The server HTML is the
 * original's (zeros, no bars); the numbers fill in once the page is running.
 */
function HistoryDialog() {
  const open = useHistoryOpen();
  const sessions = useTraining((s) => s.sessionsMap);
  const today = useToday();
  const now = today ? fromDateKey(today) : null;
  const days = now ? recentDays(sessions, now) : [];
  const weeks = now ? weeklySetCounts(sessions, now) : { thisWeek: 0, lastWeek: 0 };
  const max = Math.max(1, ...days.map((d) => d.sets));

  return (
    <div
      className={open ? 'app-modal-overlay open' : 'app-modal-overlay'}
      id="historyModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-label="Session history"
      onClick={onBackdrop(closeHistory)}
    >
      <div className="app-modal">
        <button className="modal-close" onClick={closeHistory} aria-label="Close">
          <CloseIcon size={16} />
        </button>
        <h3>Session History</h3>
        <div className="history-week-compare">
          <div className="history-week-stat">
            <div className="num" id="histThisWeek">
              {weeks.thisWeek}
            </div>
            <div className="lbl">Sets This Week</div>
          </div>
          <div className="history-week-stat">
            <div className="num" id="histLastWeek">
              {weeks.lastWeek}
            </div>
            <div className="lbl">Sets Last Week</div>
          </div>
        </div>
        <div className="history-sparkline" id="historySparkline">
          {days.map((d) => (
            <div
              key={d.date}
              className={d.sets === 0 ? 'hs-bar empty' : 'hs-bar'}
              style={{ height: `${Math.max(3, (d.sets / max) * 74)}px` }}
              title={`${d.date}: ${d.sets} sets`}
            />
          ))}
        </div>
        <p style={{ fontSize: '12px', color: 'var(--ink-dim)' }}>Last 14 days · sets completed per day, stored locally in this browser.</p>
      </div>
    </div>
  );
}
