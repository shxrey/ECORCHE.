'use client';

import { useMemo } from 'react';
import { askToConfirm, showToast } from '@/components/overlays/feedback';
import { trainingStore, useTraining } from '@/lib/training/client';
import { weekProgress } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { openHistory } from './dataTools';

const RING_CIRCUMFERENCE = 2 * Math.PI * 54;
const IDLE_TEXT = 'Zero sets logged this week. The bar is waiting.';
const INFO_TEXT = 'Tracks every working set across all 6 sessions — Leg A/B, Push A/B and Pull A/B.';
const DONE_TEXT = 'Every set of all 6 sessions is done. Start the next training week when you are ready.';

/**
 * The week as a whole (on Week): the tracker's ring with this week's share
 * of the 132 sets, then View History and Reset Entire Week, which also moves
 * on to the next training week (week 6 is the deload). The tracker's markup,
 * so the original styles apply; the numbers fill in once the page is live.
 */
export function WeekSummary() {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const progress = useMemo(() => weekProgress(doneMap), [doneMap]);
  const complete = hydrated && progress.fraction >= 1;

  const resetWeek = () =>
    askToConfirm('Reset ALL progress across every session this week? This can be undone for a few seconds after.', () => {
      const undo = trainingStore().resetWeek();
      showToast('Reset entire week.', undo);
    });

  return (
    <div className="tracker-panel week-summary">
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
          <h2>{complete ? 'Week complete. Recovery starts now.' : 'Full Week Completion'}</h2>
          <p>{complete ? DONE_TEXT : hydrated && progress.done === 0 ? IDLE_TEXT : INFO_TEXT}</p>
        </div>
      </div>
      <div className="tracker-reset-all">
        <button className="reset-btn" onClick={openHistory}>
          View History
        </button>
        <button className="reset-btn" onClick={resetWeek}>
          Reset Entire Week
        </button>
      </div>
    </div>
  );
}
