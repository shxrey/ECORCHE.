'use client';

import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { Overlays } from '@/components/overlays/Overlays';
import { CloudSync } from '@/components/sync/CloudSync';
import { TrainingRuntime } from '@/components/training/TrainingRuntime';
import { WorkoutRuntime } from '@/components/training/WorkoutRuntime';
import { useWorkoutMode } from '@/components/training/workout';
import { useUser } from '@/lib/supabase/useUser';
import { useView } from '@/lib/view';
import { AccountNudge } from './AccountNudge';
import { AppNav } from './AppNav';

/**
 * The frame around every app page (Train, Week, Program, Learn, You): the
 * menu, the floating rest timer, tempo pacer, toasts and dialogs, and the
 * runtime (saving, other tabs, Workout Mode, cloud sync). It stays mounted
 * while the lifter moves between pages (they're client-side moves), so a
 * running rest timer, the tempo pacer and Workout Mode carry on.
 *
 * Workout Mode on Train folds the menu away (as it folded the long page's
 * nav); on any other page the menu stays, so nobody gets stuck there.
 *
 * Every page is open without an account (the log is saved in the browser);
 * visitors who aren't signed in get a sign-in reminder now and then
 * (AccountNudge) and see that their log is kept in this browser (AppNav).
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const auth = useUser();
  const workoutMode = useWorkoutMode();
  const focus = workoutMode && pathname === '/train';

  return (
    <div className="app-frame" data-focus={focus ? '' : undefined}>
      <a className="app-skip" href="#main">
        Skip to content
      </a>
      <AppNav pathname={pathname} auth={auth} />
      <main id="main" className="app-main">
        {children}
        <footer className="app-footer">
          <LegalLinks />
          <p className="app-footer-sign">Not medical advice. ~ shrey</p>
        </footer>
      </main>
      <Overlays standardsHref="/program#standards" />
      <FrameEffects />
      <TrainingRuntime />
      <WorkoutRuntime />
      <CloudSync />
      <AccountNudge auth={auth} />
    </div>
  );
}

/**
 * Page-wide behaviour, drawing nothing: the colour theme follows the
 * training day being shown (body[data-group], as on the long page). Each
 * page starts its own scroll fade-in (RevealOnMount).
 */
function FrameEffects() {
  const { group } = useView();

  useEffect(() => {
    document.body.dataset.group = group;
  }, [group]);

  return null;
}
