'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { DayLetter, Group } from '@/content/types';
import { legacyAnchorTarget } from '@/lib/app/routes';
import type { Routine } from '@/lib/routine/routine';
import { useRoutine } from '@/lib/routine/useRoutine';
import { trainingStore } from '@/lib/training/client';
import { parseExerciseHash, requestOpenExercise } from '@/lib/training/jump';
import { nextSession } from '@/lib/training/next';
import { useHydrated } from '@/lib/useHydrated';
import { parseDayHash, viewStore } from '@/lib/view';

/**
 * Whether Train picks its session itself (C2 in the redesign review): from
 * the first time Train shows in a page load with no day in the address,
 * until the lifter does anything (a tap, a key, a day in the address).
 * Until then, a sync that brings sets from another device can still move it
 * on. Once per page load: coming back to Train from Week keeps the day.
 */
let picking: 'not yet' | 'on' | 'off' = 'not yet';

/** Shows the session to train next, without writing it into the address (so a reload or a bookmark picks again). */
function pickNextSession(routine: Routine) {
  const { doneMap, timers } = trainingStore().getState();
  const id = nextSession(doneMap, timers, routine);
  viewStore.show(id.slice(0, -1) as Group, id.slice(-1) as DayLetter, { writeAddress: false });
}

/**
 * Train's address and opening day, drawing nothing:
 * - opened with no day in the address, Train shows the session to train
 *   next: the one under way, else the one after the furthest done this week
 *   (src/lib/training/next.ts);
 * - a day the lifter picks lives in the address ("/train#pushB"), as it did
 *   on the long page, and typing or pasting another day's address switches
 *   to it;
 * - one exercise in the address ("/train#push-a3", from Week's muscle
 *   detail) shows its day and opens that card (lib/training/jump.ts); the
 *   address then keeps just the day;
 * - an old long-page link that reached Train ("/#volume": the server sends a
 *   signed-in lifter from "/" to Train, and the browser keeps the "#volume")
 *   goes on to the page that holds that section now.
 */
export function TrainEffects() {
  const router = useRouter();
  const routine = useRoutine();
  // The routine as it is when something happens: the effect below runs once.
  const routineNow = useRef(routine);
  useEffect(() => {
    routineNow.current = routine;
  });
  // Only once this device's data is read: the page is drawn and hydrated with
  // the protocol, and the lifter's own routine (an added "#push-a9", a day
  // with fewer exercises) arrives in the render after.
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    /** True when the address was an old anchor for another page, and the lifter is on the way there. */
    const forwardOldAnchor = () => {
      const target = legacyAnchorTarget(window.location.hash);
      if (target && !target.startsWith('/train')) {
        router.replace(target);
        return true;
      }
      // "#tracker", "#workout": Train itself. "#workoutPushB": that day.
      if (target) history.replaceState(null, '', target.slice('/train'.length) || window.location.pathname + window.location.search);
      return false;
    };
    let stopFollowingSync = () => {};
    const stopPicking = () => {
      picking = 'off';
      document.removeEventListener('pointerdown', stopPicking, true);
      document.removeEventListener('keydown', stopPicking, true);
      stopFollowingSync();
    };
    /** True when the address names one exercise ("#push-a3", from Week): shows its day and opens it. */
    const openExercise = () => {
      const target = parseExerciseHash(window.location.hash, routineNow.current);
      if (!target) return false;
      picking = 'off';
      viewStore.show(target.group, target.day, { writeAddress: false });
      viewStore.writeAddress(); // "#pushA": a reload keeps the day, not the jump
      requestOpenExercise(target.key);
      return true;
    };
    const onHashChange = () => {
      stopPicking();
      if (!openExercise() && !forwardOldAnchor()) viewStore.followAddress();
    };

    if (!openExercise() && forwardOldAnchor()) return;
    if (picking === 'not yet') picking = parseDayHash(window.location.hash) ? 'off' : 'on';
    if (picking === 'on') {
      pickNextSession(routineNow.current);
      stopFollowingSync = trainingStore().subscribe(() => {
        if (picking === 'on') pickNextSession(routineNow.current);
      });
      document.addEventListener('pointerdown', stopPicking, true);
      document.addEventListener('keydown', stopPicking, true);
    } else {
      viewStore.followAddress();
    }
    // The day is chosen and drawn (React draws a store change before a timer runs): show it.
    // app.css keeps it hidden until then, so Train never shows Legs A first and then jumps.
    const chosen = setTimeout(() => document.getElementById('main')?.setAttribute('data-day-chosen', ''), 0);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      clearTimeout(chosen);
      document.removeEventListener('pointerdown', stopPicking, true);
      document.removeEventListener('keydown', stopPicking, true);
      stopFollowingSync();
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [router, hydrated]);

  return null;
}
