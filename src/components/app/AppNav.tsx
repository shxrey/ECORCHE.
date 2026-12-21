'use client';

import Link from 'next/link';
import { useMemo, type ComponentType, type ReactNode } from 'react';
import { syncLabel, useAccountName } from '@/components/auth/account';
import { SignInLink } from '@/components/auth/SignInLink';
import { DocumentLink } from '@/components/DocumentLink';
import { FULL_ACCESS_CTA, LOCKED_PAGES_NOTE } from '@/content/nudges';
import { FEEDBACK_HREF } from '@/lib/feedback';
import { loginUrl, needsAccount } from '@/lib/app/routes';
import type { AuthState } from '@/lib/supabase/useUser';
import { useRoutine } from '@/lib/routine/useRoutine';
import { useSyncState } from '@/lib/sync/status';
import { useTraining } from '@/lib/training/client';
import { weekProgress } from '@/lib/training/progress';
import { useHydrated } from '@/lib/useHydrated';
import { IconLearn, IconLock, IconProgram, IconTrain, IconWeek, IconYou } from './icons';
import { BrandLockup } from '@/components/brand/Brand';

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
 *
 * A visitor who isn't signed in (on Program or Learn, the open preview) sees
 * the whole app with a padlock on Train, Week and You: those lead to sign in.
 */
export function AppNav({ pathname, auth }: { pathname: string; auth: AuthState }) {
  const hydrated = useHydrated();
  const sync = useSyncState();
  const signedIn = hydrated && auth.status === 'signed-in';
  // Visitors who aren't signed in train on the long page, which the logo leads back to; lifters get Train.
  const guest = hydrated && auth.status === 'signed-out';

  return (
    <nav className="app-nav" aria-label="Main">
      {guest ? (
        <DocumentLink href="/" className="app-brand nav-logo brand-lockup">
          <BrandLockup />
        </DocumentLink>
      ) : (
        <Link href="/train" className="app-brand nav-logo brand-lockup">
          <BrandLockup />
        </Link>
      )}
      <ul className="app-nav-list">
        {PAGES.map(({ href, label, Icon }) => {
          if (guest && needsAccount(href)) {
            return (
              <li key={href}>
                <DocumentLink href={loginUrl(href)} className="app-nav-link" data-locked="" title={LOCKED_PAGES_NOTE} aria-label={`${label}: sign in for full access`}>
                  <Icon />
                  <span className="app-nav-label">{label}</span>
                  <IconLock />
                </DocumentLink>
              </li>
            );
          }
          const you = href === '/you';
          return (
            <li key={href}>
              <Link
                href={href}
                className="app-nav-link"
                aria-current={isCurrent(pathname, href) ? 'page' : undefined}
                data-sync={you && signedIn ? sync.status : undefined}
                title={you && signedIn ? syncLabel(sync) : undefined}
              >
                <Icon />
                <span className="app-nav-label">{label}</span>
                {you && signedIn ? <span className="dot" aria-hidden="true" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <WeekMeter guest={guest} />
      <div className="app-nav-foot">
        <AccountChip auth={auth} />
        {/* Details are filled in on click by FeedbackLinks. */}
        <a href={FEEDBACK_HREF} className="app-nav-feedback" data-feedback="">
          Send feedback
        </a>
      </div>
    </nav>
  );
}

/**
 * "This week: 34 / 132 sets", with a bar. Wide screens only; Week has the
 * detail. A guest's week is on the long page's tracker, so theirs leads there.
 * Its name for screen readers is the text it shows ("This week 34 / 132 sets").
 */
function WeekMeter({ guest }: { guest: boolean }) {
  const doneMap = useTraining((s) => s.doneMap);
  const routine = useRoutine();
  const week = useMemo(() => weekProgress(doneMap, routine), [doneMap, routine]);
  const content: ReactNode = (
    <>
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
    </>
  );
  return guest ? (
    <DocumentLink href="/#tracker" className="app-meter">
      {content}
    </DocumentLink>
  ) : (
    <Link href="/week" className="app-meter">
      {content}
    </Link>
  );
}

/**
 * The account at the foot of the sidebar: the lifter's name and sync dot,
 * or, for a visitor who isn't signed in, that this is the preview and the
 * way to full access.
 */
function AccountChip({ auth }: { auth: AuthState }) {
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
      <div className="app-guest">
        <p className="app-guest-state" title={LOCKED_PAGES_NOTE}>
          <span className="dot" aria-hidden="true" />
          Guest · preview
        </p>
        <SignInLink className="nav-account cta app-account">{FULL_ACCESS_CTA}</SignInLink>
      </div>
    );
  }
  return null; // accounts switched off, or still finding out
}
