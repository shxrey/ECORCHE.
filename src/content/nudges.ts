import type { NudgeKind } from '@/lib/app/nudges';

/**
 * The words that ask visitors to sign in: the reminder cards and the dialog
 * (src/components/app/AccountNudge.tsx; when each one shows:
 * src/lib/app/nudges.ts), the line under the long page's tracker, the app
 * menu and the sign-in page.
 *
 * What they offer is "full access", and every claim here has to stay true
 * of it: the app (Train, Week and You need an account, src/lib/app/routes.ts;
 * Week is the only place with each muscle's sets), the log backed up as it's
 * kept (src/lib/sync, offline too), and every device in step. Without an
 * account the log lives in this browser only; signing in uploads what's
 * already here (src/lib/sync/engine.ts, "never synced"). It's free: the
 * fine print says so, so "full access", not "premium", until there's
 * something to pay for.
 */

/** What the reminder is about, when the moment has a name ("Squat, set 2"). */
export interface NudgeDetail {
  exercise?: string;
  /** 1-based, as the set buttons show it. */
  set?: number;
  /** A PR as shown: "100 kg × 8". */
  value?: string;
  /** "Push Day A". */
  day?: string;
  sets?: number;
  /** For backups: what was saved. */
  file?: 'backup' | 'csv' | 'auto';
  /** Sets ticked this week, all of them in this browser only. */
  weekSets?: number;
}

export interface NudgeWords {
  /** Small capitals above: what just happened. */
  eyebrow: string;
  title: string;
  body: string;
  /** The sign-in button. */
  cta: string;
}

/** The sign-in button's usual words. */
export const FULL_ACCESS_CTA = 'Get full access';

/** Beside every reminder's button: why it's an easy yes (sign-in is an emailed code). */
export const NUDGE_FINE_PRINT = 'Free · no password';

/** The line under the long page's tracker, for a visitor who isn't signed in (GuestNote). */
export const TRACKER_GUEST_NOTE =
  'Your week is saved in this browser only. Sign in for full access: the ÉCORCHÉ app, and every week, PR and note backed up on all your devices.';

/** On the app menu's padlocks, for a visitor who isn't signed in (AppNav). */
export const LOCKED_PAGES_NOTE = "Train, Week and You come with an account: sign in for full access. It's free.";

/** What full access is, on the sign-in page. */
export const FULL_ACCESS_PERKS: readonly { title: string; text: string }[] = [
  { title: 'The ÉCORCHÉ app.', text: "Train, a workout screen made for the gym floor, and Week, with this week's sets for every muscle." },
  { title: 'Backed up as you train.', text: 'Every set, weight, PR, note and setting, the moment you log it. It works offline too.' },
  { title: 'On every device.', text: "Tick sets on your phone at the gym, check the week on your laptop. What you've logged here comes with you." },
];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function nudgeWords(kind: NudgeKind, d: NudgeDetail = {}): NudgeWords {
  switch (kind) {
    case 'routine':
      return {
        eyebrow: 'Program · Full access',
        title: 'Make the split yours.',
        body: 'Sign in to swap, remove and reorder exercises. Your routine follows you across devices.',
        cta: 'Sign in to edit',
      };
    case 'log':
      return {
        eyebrow: 'Saved in this browser only',
        title: d.exercise && d.set ? `${d.exercise}, set ${d.set}: logged.` : 'Set logged.',
        body:
          d.weekSets && d.weekSets > 1
            ? `${d.weekSets} sets this week, all in this browser only. Sign in for full access: the ÉCORCHÉ app, and every set backed up.`
            : "Clear this browser's data and it goes with it. Sign in for full access: the ÉCORCHÉ app, and every set backed up.",
        cta: FULL_ACCESS_CTA,
      };
    case 'note':
      return {
        eyebrow: 'Saved in this browser only',
        title: d.exercise ? `Note on ${d.exercise}: saved.` : 'Note saved.',
        body: 'Sign in for full access: your notes travel with every set and PR, in the ÉCORCHÉ app on all your devices.',
        cta: FULL_ACCESS_CTA,
      };
    case 'settings':
      return {
        eyebrow: 'Saved in this browser only',
        title: 'Set it once, everywhere.',
        body: 'Sign in for full access: your units and Auto-Rest follow you to every phone and laptop you train on.',
        cta: FULL_ACCESS_CTA,
      };
    case 'backup':
      return {
        eyebrow: d.file === 'csv' ? 'CSV downloaded' : d.file === 'auto' ? 'Auto-backup on' : 'Backup downloaded',
        title: 'Or never think about backups again.',
        body: "Sign in for full access: every set is backed up the moment you tick it, and it's on all your devices.",
        cta: FULL_ACCESS_CTA,
      };
    case 'import':
      return {
        eyebrow: 'Backup imported',
        title: "Your history's back. Now keep it safe.",
        body: "Sign in for full access: it's saved to your account and on every device, with no files to look after.",
        cta: FULL_ACCESS_CTA,
      };
    case 'pr':
      return {
        eyebrow: '🏆 New PR · this browser only',
        title: d.exercise && d.value ? `${d.exercise}: ${d.value}.` : 'New personal record.',
        body: 'A record kept in one browser can vanish with its data. Sign in for full access and every PR is yours for good.',
        cta: 'Save my PRs',
      };
    case 'session':
      return {
        eyebrow: 'Session complete',
        title: d.day && d.sets ? `${d.day} done: ${plural(d.sets, 'set')}.` : 'Session done.',
        body: "It's saved in this browser only. Sign in for full access: it's backed up, and Week shows your sets for every muscle.",
        cta: FULL_ACCESS_CTA,
      };
    case 'workout':
      return {
        eyebrow: 'Workout finished',
        title: d.sets ? `${plural(d.sets, 'set')} this workout.` : 'Workout finished.',
        body: 'Next time, train in the ÉCORCHÉ app: a screen made for the gym, with every set backed up. Sign in for full access.',
        cta: FULL_ACCESS_CTA,
      };
    case 'week':
      return {
        eyebrow: 'Week complete',
        title: d.sets ? `All ${d.sets} sets. A full week.` : 'A full week.',
        body: "That's a whole week of work in one browser. Sign in for full access, so it's never lost, on any device.",
        cta: 'Keep my week',
      };
  }
}

export interface InviteWords {
  eyebrow: string;
  /** The heading, then its last words in the accent colour. */
  title: string;
  accent: string;
  body: string;
  cta: string;
  later: string;
  fine: string;
}

/** The dialog that invites a visitor in, once per visit (src/lib/app/nudges.ts), given the sets they've ticked this week. */
export function inviteWords(weekSets: number): InviteWords {
  const logged = weekSets > 0;
  return {
    eyebrow: 'Full access · free',
    title: logged ? 'Keep every' : 'Unlock the',
    accent: logged ? 'rep' : 'full app',
    body: logged
      ? `You've logged ${plural(weekSets, 'set')} this week, in this browser only. One free account backs it all up and opens the full ÉCORCHÉ app.`
      : 'Like what you see? One free account opens all of it:',
    cta: FULL_ACCESS_CTA,
    later: 'Maybe later',
    fine: 'No password: we email you a code.',
  };
}
