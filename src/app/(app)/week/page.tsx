import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';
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
 * then each muscle's sets done against sets planned. Needs an account
 * (src/proxy.ts).
 */
export default function WeekPage() {
  return (
    <div className="section app-page week-page">
      <PageHeader eyebrow="Your Week" title={<>This <span className="accent">Week</span></>} />
      <TrainingWeekBanner id="weekBanner" />
      <WeekSummary />
      <MuscleWeek />
    </div>
  );
}
