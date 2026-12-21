import type { Metadata } from 'next';
import { AccountSection } from '@/components/account/AccountSection';
import { OwnExercises } from '@/components/app/OwnExercises';
import { PageHeader } from '@/components/app/PageHeader';
import { RoutineSetting } from '@/components/app/RoutineSetting';
import { ThemeSetting } from '@/components/app/ThemeSetting';
import { BackupButtons } from '@/components/training/BackupButtons';
import { TrainingSettings } from '@/components/training/TrainingSettings';

export const metadata: Metadata = {
  title: 'You — ÉCORCHÉ',
  robots: { index: false }, // private page: keep it out of search results
};

/**
 * You: what's set once and rarely touched, off the screen used mid-set.
 * Training settings, the lifter's data (backups and CSV: everyone's safety
 * net, so near the top) and the account, which used to be /account
 * (next.config.ts redirects there). Needs an account (src/proxy.ts).
 */
export default function YouPage() {
  return (
    <div className="section app-page you-page">
      <PageHeader eyebrow="You" title={<>Settings &amp; <span className="accent">Account</span></>} />

      <section className="you-group" aria-labelledby="you-training">
        <h2 id="you-training">Training</h2>
        <TrainingSettings />
        <p className="you-note">Voice cues, high contrast and the tempo pacer are on Train&apos;s session bar, where you use them.</p>
        <RoutineSetting />
      </section>

      <section className="you-group" aria-labelledby="you-appearance">
        <h2 id="you-appearance">Appearance</h2>
        <ThemeSetting />
        <p className="you-note">Light is easier to read in a bright gym or outdoors. &ldquo;Phone&rdquo; follows your phone&apos;s own light or dark setting. Kept on this device.</p>
      </section>

      <section className="you-group" aria-labelledby="you-exercises">
        <h2 id="you-exercises">Your exercises</h2>
        <OwnExercises />
        <p className="you-note">
          Exercises you make appear in the exercise picker on Program, under their main muscle. They go in your backups and sync to your account. Archiving
          one hides it from the picker; its history stays.
        </p>
      </section>

      <section className="you-group" aria-labelledby="you-data">
        <h2 id="you-data">Your data</h2>
        <p className="you-note">
          Export a backup now and then: it&apos;s one file with your routine, sets, weights, notes and settings, and Import Backup brings it all back on any device. CSV
          is your log for a spreadsheet.
        </p>
        <div className="you-buttons">
          <BackupButtons />
        </div>
      </section>

      <section className="you-group you-account" aria-label="Account">
        <AccountSection />
      </section>
    </div>
  );
}
