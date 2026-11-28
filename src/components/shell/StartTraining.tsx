import { DocumentLink } from '@/components/DocumentLink';
import { Accent, SectionIntro } from '@/components/sections/SectionIntro';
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
 * Where the long page's tracker was: the way into the app. Logging needs an
 * account (decided 28 Nov 2026), so "Start training" goes to Train, and the
 * server sends anyone who isn't signed in to the sign-in page first, then on
 * to Train (src/proxy.ts). Keeps the tracker's id, so old "/#tracker" links
 * still land here.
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
        <DocumentLink href="/train" className="auth-btn auth-btn-link start-training-btn">
          Start training
        </DocumentLink>
        {isSupabaseConfigured ? (
          <p className="start-training-note">
            Free. Sign in with your email: no password, we send you a code. Your workouts sync between your phone at the gym and your laptop. Already
            logged sets on this device? They&apos;re kept, and upload to your account when you sign in.
          </p>
        ) : (
          <p className="start-training-note">Your progress is saved on this device.</p>
        )}
      </div>
    </section>
  );
}
