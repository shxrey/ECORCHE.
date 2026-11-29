import type { NudgeKind } from '@/lib/app/nudges';

/**
 * The words on the sign-in reminders (src/components/app/AccountNudge.tsx;
 * when each one shows: src/lib/app/nudges.ts). Every claim here has to
 * stay true: without an account the log lives in this browser only;
 * signing in uploads what's already here (src/lib/sync/engine.ts, "never
 * synced") and then keeps every device in step.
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
}

export interface NudgeWords {
  /** Small capitals above: what just happened. */
  eyebrow: string;
  title: string;
  body: string;
  /** The sign-in button. */
  cta: string;
}

/** Beside every reminder's button: why it's an easy yes (sign-in is an emailed code). */
export const NUDGE_FINE_PRINT = 'Free · no password';

/** The line under the week (Week, and the long page's tracker), for a visitor who isn't signed in (GuestNote). */
export const WEEK_GUEST_NOTE = 'Your week is saved in this browser only. Sign in and every week, your history and your PRs are backed up, on all your devices.';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function nudgeWords(kind: NudgeKind, d: NudgeDetail = {}): NudgeWords {
  switch (kind) {
    case 'log':
      return {
        eyebrow: 'Saved in this browser only',
        title: d.exercise && d.set ? `${d.exercise}, set ${d.set}: logged.` : 'Set logged.',
        body: "Clear this browser's data and it goes with it. Sign in and every set is backed up, on your phone and your laptop.",
        cta: 'Keep my log',
      };
    case 'note':
      return {
        eyebrow: 'Saved in this browser only',
        title: d.exercise ? `Note on ${d.exercise}: saved.` : 'Note saved.',
        body: 'Sign in and your notes travel with every set and PR, wherever you train.',
        cta: 'Sign in',
      };
    case 'settings':
      return {
        eyebrow: 'Saved in this browser only',
        title: 'Set it once, everywhere.',
        body: 'Sign in and your units and Auto-Rest follow you to every phone and laptop you train on.',
        cta: 'Sign in',
      };
    case 'backup':
      return {
        eyebrow: d.file === 'csv' ? 'CSV downloaded' : d.file === 'auto' ? 'Auto-backup on' : 'Backup downloaded',
        title: 'Or never think about backups again.',
        body: "Signed in, every set is backed up the moment you tick it, and it's on all your devices.",
        cta: 'Sign in',
      };
    case 'import':
      return {
        eyebrow: 'Backup imported',
        title: "Your history's back. Now keep it safe.",
        body: "Sign in and it's saved to your account and on every device, with no files to look after.",
        cta: 'Sign in',
      };
    case 'pr':
      return {
        eyebrow: '🏆 New PR · this browser only',
        title: d.exercise && d.value ? `${d.exercise}: ${d.value}.` : 'New personal record.',
        body: 'A record kept in one browser can vanish with its data. Sign in and every PR is yours for good.',
        cta: 'Save my PRs',
      };
    case 'session':
      return {
        eyebrow: 'Session complete',
        title: d.day && d.sets ? `${d.day} done: ${plural(d.sets, 'set')}.` : 'Session done.',
        body: "It's saved in this browser only. Sign in to back up this session, and every one before it, on all your devices.",
        cta: 'Back it up',
      };
    case 'workout':
      return {
        eyebrow: 'Workout finished',
        title: d.sets ? `${plural(d.sets, 'set')} this workout.` : 'Workout finished.',
        body: 'Saved in this browser only. Sign in and your workouts follow you: tick sets on your phone, check the week on your laptop.',
        cta: 'Sign in to sync',
      };
    case 'week':
      return {
        eyebrow: 'Week complete',
        title: d.sets ? `All ${d.sets} sets. A full week.` : 'A full week.',
        body: "That's a whole week of work in one browser. Sign in so it's never lost, and start next week on any device.",
        cta: 'Keep my week',
      };
  }
}
