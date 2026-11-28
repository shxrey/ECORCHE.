import { DocumentLink } from '@/components/DocumentLink';
import { Accent, SectionIntro } from '@/components/sections/SectionIntro';
import { loginUrl } from '@/lib/app/routes';
import { isSupabaseConfigured } from '@/lib/supabase/config';

/** The training week, in the order it's trained (the Standards section's order). */
const WEEK: { name: string; color: string }[] = [
  { name: 'Legs A', color: 'var(--frost)' },
  { name: 'Push A', color: 'var(--flame)' },
  { name: 'Pull A', color: 'var(--moss)' },
  { name: 'Legs B', color: 'var(--frost)' },
  { name: 'Push B', color: 'var(--flame)' },
  { name: 'Pull B', color: 'var(--moss)' },
];

/**
 * Where the long page's tracker was: the way into the app. "Start training"
 * opens Train for everyone, no account needed (the log is saved in the
 * browser, as on the original site); signing in is offered alongside, for
 * backing it up and syncing it between devices. Keeps the tracker's id, so
 * old "/#tracker" links still land here.
 */
export function StartTraining() {
  return (
    <section className="section" id="tracker">
      <SectionIntro eyebrow="Your Week" title={<>Start <Accent>Training</Accent></>}>
        Log every set as you lift: weight, reps and RIR, a rest timer between sets, PRs spotted for you, and a running count of the week&apos;s 132 sets.
      </SectionIntro>
      <div className="start-training reveal">
        <ol className="start-training-week" aria-label="The training week">
          {WEEK.map((day, i) => (
            <li key={day.name}>
              <span className="n">{String(i + 1).padStart(2, '0')}</span>
              <span className="dot" style={{ background: day.color }} aria-hidden="true" />
              {day.name}
            </li>
          ))}
          <li className="rest">
            <span className="n">07</span>Rest
          </li>
        </ol>
        <div className="start-training-actions">
          <DocumentLink href="/train" className="auth-btn auth-btn-link start-training-btn">
            Start training
          </DocumentLink>
          {isSupabaseConfigured ? (
            <DocumentLink href={loginUrl('/train')} className="start-training-signin">
              or sign in to sync
            </DocumentLink>
          ) : null}
        </div>
        {isSupabaseConfigured ? (
          <p className="start-training-note">
            Free, and no account needed: your log is saved in this browser. Sign in whenever you like (no password, we email you a code) to back it up and
            carry it between your phone at the gym and your laptop. Everything you&apos;ve logged comes with you.
          </p>
        ) : (
          <p className="start-training-note">Free, and no account needed: your progress is saved in this browser.</p>
        )}
      </div>
    </section>
  );
}
