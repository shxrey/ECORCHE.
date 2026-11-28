'use client';

import { useEffect } from 'react';
import { viewStore } from '@/lib/view';
import { warmUpVoices } from './voice';
import { finishWorkoutMode, hideRest, inWorkoutMode, keepScreenOn, letScreenSleep, stopTempo, subscribeWorkoutMode, tempoActive, tickRest } from './workout';

/** Train, where the workout is (other app pages keep running Workout Mode, but have no days to swipe). */
const onTrain = () => window.location.pathname === '/train';

/**
 * The page-wide side of the gym tools, drawing nothing (the tools
 * themselves are workout.ts). It lives in the app pages' frame, so it keeps
 * going while the lifter switches pages:
 * - Workout Mode: marks the page (body.kiosk-mode; on Train the frame folds
 *   its menu and the session strip away, AppFrame), scrolls to the shown
 *   day, swipes between Day A and B, keeps the screen on;
 * - showing another day hides the rest timer;
 * - back in the tab, the rest timer catches up at once (phones throttle a
 *   background tab's timers); leaving it stops the tempo pacer.
 */
export function WorkoutRuntime() {
  useEffect(() => {
    warmUpVoices();
    let on = inWorkoutMode();

    const stopWorkoutMode = subscribeWorkoutMode(() => {
      if (inWorkoutMode() === on) return;
      on = inWorkoutMode();
      document.body.classList.toggle('kiosk-mode', on);
      if (on && onTrain()) {
        const { group, day } = viewStore.get();
        setTimeout(() => document.getElementById(`${group}${day}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    });

    const stopView = viewStore.subscribe(hideRest);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tickRest();
        if (inWorkoutMode()) keepScreenOn(); // the phone drops the wake lock when the tab is left
      } else {
        letScreenSleep();
        if (tempoActive()) stopTempo(); // no buzzing and talking with nobody looking
      }
    };

    // A clear sideways swipe in Workout Mode: left for Day B, right for Day A
    // (for when the phone is on the floor mid-set). Steep or short moves are
    // left alone, so scrolling still works.
    let startX = 0;
    let startY = 0;
    let tracking = false;
    const onTouchStart = (e: TouchEvent) => {
      // Only on Train: Workout Mode carries on while the lifter looks at other pages.
      if (!inWorkoutMode() || e.touches.length !== 1 || !onTrain()) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      if (!inWorkoutMode()) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (navigator.vibrate) navigator.vibrate(15);
      viewStore.showDay(dx < 0 ? 'B' : 'A');
    };

    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      // Leaving the page: nothing keeps buzzing, counting or holding the screen on.
      stopTempo();
      hideRest();
      finishWorkoutMode();
      stopWorkoutMode();
      stopView();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  return null;
}
