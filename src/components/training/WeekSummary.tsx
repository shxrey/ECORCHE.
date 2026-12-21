'use client';

import { useMemo } from 'react';
import { PROTOCOL, routineSummary } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useTraining } from '@/lib/training/client';
import { weekProgress } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { askToResetWeek, openHistory } from './dataTools';

const RING_CIRCUMFERENCE = 2 * Math.PI * 54;
/** The line beside the ring while nothing is logged (the long page's tracker says it too). */
export const WEEK_IDLE_TEXT = 'Zero sets logged this week. The bar is waiting.';
const INFO_TEXT = 'Tracks every working set across all 6 sessions — Leg A/B, Push A/B and Pull A/B.';
const DONE_TEXT = 'Every set of all 6 sessions is done. Start the next training week when you are ready.';

/**
 * The tracker's ring: this week's share of planned sets, with a heading and
 * a line beside it (on Week, and in the long page's tracker). The tracker's
 * markup, so the original styles apply; the numbers fill in once the page
 * is live.
 */
export function WeekRing({ heading: Heading, title, text }: { heading: 'h2' | 'h5'; title: string; text: string }) {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const progress = useMemo(() => weekProgress(doneMap, routine), [doneMap, routine]);
  return (
    <div className="tracker-top">
      <div className="tracker-ring-wrap">
        <svg viewBox="0 0 128 128">
          <defs>
            <linearGradient id="trackerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#369973" />
              <stop offset="50%" stopColor="#E8B23D" />
              <stop offset="100%" stopColor="#E45228" />
            </linearGradient>
          </defs>
          <circle className="tracker-ring-bg" cx="64" cy="64" r="54" />
          <circle
            className="tracker-ring-fill"
            id="masterRing"
            cx="64"
            cy="64"
            r="54"
            strokeDasharray="339.3"
            strokeDashoffset="339.3"
            style={hydrated ? { strokeDashoffset: RING_CIRCUMFERENCE * (1 - progress.fraction) } : undefined}
          />
        </svg>
        <div className="tracker-ring-text">
          <span className="big" id="masterRingText">
            {Math.round(progress.fraction * 100)}%
          </span>
          <span className="small" id="masterRingSets">
            {progress.done}/{progress.total} sets
          </span>
        </div>
      </div>
      <div className="tracker-info">
        <Heading>{title}</Heading>
        <p>{text}</p>
        {routine !== PROTOCOL && <p className="routine-summary">{routineSummary(routine)}</p>}
      </div>
    </div>
  );
}

/**
 * The week as a whole (on Week): the tracker's ring with this week's share
 * of planned sets, then View History and Reset Entire Week, which also moves
 * on to the next training week (week 6 is the deload).
 */
export function WeekSummary() {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const progress = useMemo(() => weekProgress(doneMap, routine), [doneMap, routine]);
  const complete = hydrated && progress.fraction >= 1;

  return (
    <div className="tracker-panel week-summary">
      <WeekRing
        heading="h2"
        title={complete ? 'Week complete. Recovery starts now.' : 'Full Week Completion'}
        text={complete ? DONE_TEXT : hydrated && progress.done === 0 ? WEEK_IDLE_TEXT : INFO_TEXT}
      />
      <div className="tracker-reset-all">
        <button className="reset-btn" onClick={openHistory}>
          View History
        </button>
        <button className="reset-btn" onClick={askToResetWeek}>
          Reset Entire Week
        </button>
      </div>
    </div>
  );
}
