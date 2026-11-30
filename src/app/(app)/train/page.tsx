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
 * and the shown session's exercises to tick and log. It opens on the session
 * to train next (TrainEffects), and its cards are the faster ones: the boxes
 * first, one tap to log and tick a set, the next exercise opening by itself,
 * the science in "Form & science" (step 2 of the redesign). The rest timer
 * (docked, saying what's next) and Workout Mode belong to the frame around
 * it, so they carry on across pages.
 */
export default function TrainPage() {
  return (
    <>
      {/* For screen readers and outlines: each session's own title is a level-2 heading. */}
      <h1 className="visually-hidden">Train</h1>
      <TrainingMinibar pinned />
      <SessionStrip />
      <TrainingWorkout flow="app" />
      <TrainEffects />
    </>
  );
}
