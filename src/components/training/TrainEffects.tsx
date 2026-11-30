'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { legacyAnchorTarget } from '@/lib/app/routes';
import { viewStore } from '@/lib/view';

/**
 * Train's address, drawing nothing:
 * - the shown day lives in it ("/train#pushB"), as it did on the long page,
 *   and typing or pasting another day's address switches to it;
 * - an old long-page link that reached Train ("/#volume": the server sends a
 *   signed-in lifter from "/" to Train, and the browser keeps the "#volume")
 *   goes on to the page that holds that section now.
 */
export function TrainEffects() {
  const router = useRouter();

  useEffect(() => {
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
    const onHashChange = () => {
      if (!forwardOldAnchor()) viewStore.followAddress();
    };

    if (forwardOldAnchor()) return;
    viewStore.followAddress();
    viewStore.writeAddress();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [router]);

  return null;
}
