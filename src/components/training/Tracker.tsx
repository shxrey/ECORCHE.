'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { GuestNote } from '@/components/auth/GuestNote';
import { Accent, SectionIntro } from '@/components/sections/SectionIntro';
import { TRACKER_GUEST_NOTE } from '@/content/nudges';
import type { DayLetter, Group } from '@/content/types';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useTraining } from '@/lib/training/client';
import { weekProgress } from '@/lib/training/progress';
import { scrollBehavior } from '@/lib/motion';
import { useHydrated } from '@/lib/useHydrated';
import { viewStore } from '@/lib/view';
import { BackupButtons } from './BackupButtons';
import { fireConfetti } from './confetti';
import { askToResetWeek, openHistory, stopAutoBackup } from './dataTools';
import { SessionCards, TrainingWeekBanner } from './SessionStrip';
import { TrainingSettings } from './TrainingSettings';
import { WEEK_IDLE_TEXT, WeekRing } from './WeekSummary';

const INFO_TEXT = 'Tracks every working set across all 6 sessions — Leg A/B, Push A/B and Pull A/B. Progress persists locally in this browser between visits.';

/**
 * The long page's "Weekly Progress Tracker", as on the original site: the
 * training-week banner, kg/lb and Auto-Rest, the week ring, a card per day
 * (tap one to jump to it in the workout below), and the data buttons
 * (history, backups, CSV, reset). Built from the same parts as Train, Week
 * and You, on the same training store: a set ticked here is ticked there.
 *
 * The server HTML is the original page's (npm run verify:legacy checks it);
 * the live numbers fill in once the page is running. A visitor who isn't
 * signed in also gets a line under it: the log is only in this browser,
 * and what full access adds (GuestNote).
 */
export function Tracker() {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const progress = useMemo(() => weekProgress(doneMap, routine), [doneMap, routine]);
  const [celebrating, setCelebrating] = useState(false);
  const celebrated = useRef(false);

  // Auto-backup is for this visit: leaving the page turns it off.
  useEffect(() => stopAutoBackup, []);

  // A completed week: confetti, and the heading says so for 6 seconds.
  useEffect(() => {
    if (!hydrated) return;
    if (progress.fraction >= 1 && !celebrated.current) {
      celebrated.current = true;
      fireConfetti();
      setCelebrating(true);
      const t = setTimeout(() => setCelebrating(false), 6000);
      return () => clearTimeout(t);
    }
    if (progress.fraction < 1) celebrated.current = false;
  }, [hydrated, progress.fraction]);

  const jumpTo = (group: Group, day: DayLetter) => {
    viewStore.show(group, day);
    document.getElementById('workout')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  };

  return (
    <section className="section" id="tracker">
      <SectionIntro eyebrow="Your Week" title={<>Weekly <Accent>Progress Tracker</Accent></>}>
        Every set you log on any of the 6 days below is saved automatically in this browser, so your progress is still here next time you open this file. Tap a day card to jump straight to it.
      </SectionIntro>
      <TrainingWeekBanner />

      <div className="tracker-panel reveal">
        <TrainingSettings />
        <WeekRing
          heading="h5"
          title={celebrating && progress.fraction >= 1 ? 'Week complete. Recovery starts now.' : 'Full Week Completion'}
          text={hydrated && progress.done === 0 ? WEEK_IDLE_TEXT : INFO_TEXT}
        />
        <SessionCards onPick={jumpTo} />
        <div className="tracker-reset-all">
          <button className="reset-btn" onClick={openHistory}>
            View History
          </button>
          <BackupButtons />
          <button className="reset-btn" onClick={askToResetWeek}>
            Reset Entire Week
          </button>
        </div>
      </div>
      <GuestNote>{TRACKER_GUEST_NOTE}</GuestNote>
    </section>
  );
}
