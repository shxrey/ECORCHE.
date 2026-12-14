'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { Overlays } from '@/components/overlays/Overlays';
import { CloudSync } from '@/components/sync/CloudSync';
import { TrainingRuntime } from '@/components/training/TrainingRuntime';
import { WorkoutRuntime } from '@/components/training/WorkoutRuntime';
import { useWorkoutMode } from '@/components/training/workout';
import { loginUrl, needsAccount } from '@/lib/app/routes';
import { useHydrated } from '@/lib/useHydrated';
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
 * The app is what an account adds: Train, Week and You need one. Program
 * and Learn are open to everyone, a preview of it, with the locked pages
 * shown in the menu (AppNav), and after a few minutes the same invitation
 * as the long page (AccountNudge). Visitors without an account train on the
 * long page, which has the whole original site.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const auth = useUser();
  const workoutMode = useWorkoutMode();
  const focus = workoutMode && pathname === '/train';

  // Train, Week and You need an account. The server sends visitors who
  // aren't signed in to the sign-in page before any of this loads
  // (src/proxy.ts); this catches the rest, such as a session that was no
  // longer valid. Signing out on purpose isn't caught: the You page leaves
  // for the long page itself.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (auth.status === 'signed-in') wasSignedIn.current = true;
    if (auth.status !== 'signed-out' || wasSignedIn.current || !needsAccount(pathname)) return;
    window.location.replace(loginUrl(pathname + window.location.search + window.location.hash));
  }, [auth.status, pathname]);

  return (
    <div
      className="app-frame"
      data-ready={hydrated && auth.status !== 'loading' ? '' : undefined}
      data-focus={focus ? '' : undefined}
      data-train={pathname === '/train' ? '' : undefined}
      data-week={pathname === '/week' ? '' : undefined}
    >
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
      <Overlays standardsHref="/program#standards" restDock />
      <FrameEffects />
      <TrainingRuntime />
      <WorkoutRuntime />
      <CloudSync />
      <AccountNudge />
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
