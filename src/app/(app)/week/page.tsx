import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';
import { GuestNote } from '@/components/auth/GuestNote';
import { MuscleWeek } from '@/components/training/MuscleWeek';
import { TrainingWeekBanner } from '@/components/training/SessionStrip';
import { WeekSummary } from '@/components/training/WeekSummary';

export const metadata: Metadata = {
  title: 'Week — ÉCORCHÉ',
  robots: { index: false }, // a lifter's own week: nothing for search engines
};

/**
 * Week: how this training week is going. The whole week's share of the 132
 * sets (with history and the reset that starts the next training week),
 * then each muscle's sets done against sets planned. Visitors who aren't
 * signed in also get a line on keeping it (GuestNote).
 */
export default function WeekPage() {
  return (
    <div className="section app-page week-page">
      <PageHeader eyebrow="Your Week" title={<>This <span className="accent">Week</span></>} />
      <TrainingWeekBanner id="weekBanner" />
      <WeekSummary />
      <GuestNote>Your week is saved in this browser only. Sign in and every week, your history and your PRs are backed up, on all your devices.</GuestNote>
      <MuscleWeek />
    </div>
  );
}
