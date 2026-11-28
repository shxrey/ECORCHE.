'use client';

import Link from 'next/link';
import { useMemo, type ComponentType } from 'react';
import { syncLabel, useAccountName } from '@/components/auth/account';
import { DocumentLink } from '@/components/DocumentLink';
import { FEEDBACK_HREF } from '@/lib/feedback';
import { loginUrl } from '@/lib/app/routes';
import type { AuthState } from '@/lib/supabase/useUser';
import { useSyncState } from '@/lib/sync/status';
import { useTraining } from '@/lib/training/client';
import { weekProgress } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { IconLearn, IconProgram, IconTrain, IconWeek, IconYou } from './icons';

const PAGES: { href: string; label: string; Icon: ComponentType }[] = [
  { href: '/train', label: 'Train', Icon: IconTrain },
  { href: '/week', label: 'Week', Icon: IconWeek },
  { href: '/program', label: 'Program', Icon: IconProgram },
  { href: '/learn', label: 'Learn', Icon: IconLearn },
  { href: '/you', label: 'You', Icon: IconYou },
];

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * The app's menu: a sidebar on a wide screen (logo, the five pages, this
 * week's sets, the account) and a tab bar at the bottom on a phone (the five
 * pages only). Links are client-side moves (next/link), so the frame, and
 * the timers in it, stay put.
 */
export function AppNav({ pathname, auth }: { pathname: string; auth: AuthState }) {
  const hydrated = useHydrated();
  const sync = useSyncState();
  const signedIn = hydrated && auth.status === 'signed-in';
  // Visitors who aren't signed in get the long page, which explains the program; lifters get Train.
  const brandToFrontDoor = hydrated && auth.status === 'signed-out';

  return (
    <nav className="app-nav" aria-label="Main">
      {brandToFrontDoor ? (
        <DocumentLink href="/" className="app-brand nav-logo">
          ÉCORCHÉ<span>.</span>
        </DocumentLink>
      ) : (
        <Link href="/train" className="app-brand nav-logo">
          ÉCORCHÉ<span>.</span>
        </Link>
      )}
      <ul className="app-nav-list">
        {PAGES.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="app-nav-link"
              aria-current={isCurrent(pathname, href) ? 'page' : undefined}
              data-sync={href === '/you' && signedIn ? sync.status : undefined}
              title={href === '/you' && signedIn ? syncLabel(sync) : undefined}
            >
              <Icon />
              <span className="app-nav-label">{label}</span>
              {href === '/you' && signedIn ? <span className="dot" aria-hidden="true" /> : null}
            </Link>
          </li>
        ))}
      </ul>
      <WeekMeter />
      <div className="app-nav-foot">
        <AccountChip auth={auth} pathname={pathname} />
        {/* Details are filled in on click by FeedbackLinks. */}
        <a href={FEEDBACK_HREF} className="app-nav-feedback" data-feedback="">
          Send feedback
        </a>
      </div>
    </nav>
  );
}

/** "This week: 34 / 132 sets", with a bar. Wide screens only; Week has the detail. */
function WeekMeter() {
  const doneMap = useTraining((s) => s.doneMap);
  const week = useMemo(() => weekProgress(doneMap), [doneMap]);
  return (
    <Link href="/week" className="app-meter" aria-label={`This week: ${week.done} of ${week.total} sets`}>
      <span className="app-meter-label">This week</span>
      <span className="app-meter-num">
        {week.done}
        <span>
          {' '}
          / {week.total} sets
        </span>
      </span>
      <span className="app-meter-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${week.fraction})` }} />
      </span>
    </Link>
  );
}

/** The account at the foot of the sidebar: the lifter's name and sync dot, or "Sign in". */
function AccountChip({ auth, pathname }: { auth: AuthState; pathname: string }) {
  const hydrated = useHydrated();
  const sync = useSyncState();
  const name = useAccountName(auth);
  if (!hydrated) return null;
  if (auth.status === 'signed-in') {
    return (
      <Link href="/you" className="nav-account app-account" data-sync={sync.status} title={`${auth.user.email ?? 'Account'} · ${syncLabel(sync)}`}>
        <span className="dot" aria-hidden="true" />
        <span className="name">{name}</span>
      </Link>
    );
  }
  if (auth.status === 'signed-out') {
    return (
      <DocumentLink href={loginUrl(pathname)} className="nav-account cta app-account">
        Sign in
      </DocumentLink>
    );
  }
  return null; // accounts switched off, or still finding out
}
