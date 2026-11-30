import type { Metadata } from 'next';
import { SessionStrip } from '@/components/training/SessionStrip';
import { TrainEffects } from '@/components/training/TrainEffects';
import { TrainingMinibar } from '@/components/training/TrainingMinibar';
import { TrainingWorkout } from '@/components/training/TrainingWorkout';

export const metadata: Metadata = {
  title: 'Train — ÉCORCHÉ',
  robots: { index: false }, // a lifter's own workout: nothing for search engines
};

/**
 * Train: the session bar pinned on top, the week's six sessions as a strip,
 * and the shown session's exercises to tick and log. The rest timer and
 * Workout Mode belong to the frame around it, so they carry on across pages.
 */
export default function TrainPage() {
  return (
    <>
      <TrainingMinibar pinned />
      <SessionStrip />
      <TrainingWorkout />
      <TrainEffects />
    </>
  );
}
