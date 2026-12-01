'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { MuscleMap } from '@/components/app/MuscleMap';
import { WEEK_MUSCLES } from '@/content/muscleUse';
import { volumeCards } from '@/content/volume';
import { useToday, useTraining } from '@/lib/training/client';
import { formatRecency } from '@/lib/training/dates';
import { completedSetsFor, lastTrainedDate, plannedSetsFor } from '@/lib/training/volume';
import { useHydrated } from '@/lib/useHydrated';

/**
 * "Am I hitting my volume?": each muscle's ticked sets this training week
 * against the sets the week plans for it, as a bar, with when it was last
 * trained. Muscles and colours are the Volume section's; sets count every
 * exercise tagged with the muscle (lib/training/volume.ts), so a fully
 * ticked week fills every bar.
 */
export function MuscleWeek() {
  const hydrated = useHydrated();
  const doneMap = useTraining((s) => s.doneMap);
  const logMap = useTraining((s) => s.logMap);
  const today = useToday();
  const rows = useMemo(
    () =>
      volumeCards.map((card) => {
        const planned = plannedSetsFor(card.muscle) ?? card.sets;
        const done = completedSetsFor(card.muscle, doneMap) ?? 0;
        return { card, planned, done };
      }),
    [doneMap],
  );

  // the figure: each muscle as bright as the share of its planned sets done
  const lit = rows.flatMap(({ card, planned, done }) => (WEEK_MUSCLES[card.muscle.toLowerCase()] ?? []).map((m) => ({ m, act: hydrated ? done / planned : 0 })));

  return (
    <section className="muscle-week" aria-labelledby="muscle-week-title">
      <h2 id="muscle-week-title">Sets by muscle</h2>
      <p className="muscle-week-lead">This week&apos;s ticked sets for each muscle, against what the program plans for it.</p>
      <figure className="muscle-week-figure">
        <MuscleMap uses={lit} className="week-map" label="Your week on the body: the more of a muscle's planned sets are done, the brighter it is." />
        <figcaption>Brighter: more of that muscle&apos;s sets done this week.</figcaption>
      </figure>
      <ul className="muscle-week-list">
        {rows.map(({ card, planned, done }) => {
          const last = hydrated && today ? lastTrainedDate(card.muscle, logMap) : null;
          const full = done >= planned;
          return (
            <li
              key={card.muscle}
              className={full ? 'muscle-week-row complete' : 'muscle-week-row'}
              data-muscle={card.muscle}
            >
              <span className="muscle-week-name">
                {card.muscle}
                {last ? <span className="muscle-week-last">last trained {formatRecency(last, today)}</span> : null}
              </span>
              <span className="muscle-week-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${Math.min(1, done / planned)})`, background: card.fill }} />
              </span>
              <span className="muscle-week-count">
                {done}
                <span> / {planned}</span>
                <span className="visually-hidden"> sets</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muscle-week-note">
        Every set of an exercise that works a muscle counts for it, so biceps also count the pulldowns and forearms the hammer-grip curls: more than the
        direct sets on <Link href="/learn/volume">Learn → Volume</Link>, which explains the numbers and the 10–20 set growth zone.
      </p>
    </section>
  );
}
