import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/app/PageHeader';
import { ProgramDays } from '@/components/program/ProgramDays';
import { Accent, SectionIntro } from '@/components/sections/SectionIntro';
import { Standards } from '@/components/sections/Standards';
import { TempoCard } from '@/components/sections/TempoCard';
import { RevealOnMount } from '@/components/shell/RevealOnMount';

const description =
  'The ÉCORCHÉ 6-day Push / Pull / Legs A-B split at a glance: 46 exercises with their sets, reps, RIR and muscles, plus the tempo, rest, warm-up, progression and deload rules.';

export const metadata: Metadata = {
  title: 'Program — ÉCORCHÉ',
  description,
  alternates: { canonical: '/program' },
  openGraph: { title: 'The 6-Day Split — ÉCORCHÉ', description, url: '/program' },
};

/**
 * Program: the whole split at a glance (a day at a time, each exercise one
 * tap from its detail), then the short "how to train" rules. The deeper
 * reasoning is in Learn. Public, so anyone can read it and search engines
 * can find it.
 */
export default function ProgramPage() {
  return (
    <>
      <div className="section app-page">
        <PageHeader eyebrow="Program" title={<>The <span className="accent">6-Day</span> Split</>}>
          46 exercises and 132 hard sets a week: two sessions each of Legs, Push and Pull, then a rest day. Pick a day to see its exercises; tap one for
          its cues and the science behind it.
        </PageHeader>
        <ProgramDays />
      </div>

      <section className="section" id="tempo">
        <SectionIntro eyebrow="Every Rep" title={<>Tempo <Accent>3-1-X</Accent></>}>
          Every working set, every day: lower for 3 seconds, hold the stretch for 1, then drive up as hard as strict form allows. Most sets stop one or two
          reps short of failure (1–2 RIR). <Link href="/learn/tempo">Why this tempo</Link> · <Link href="/learn/intensity">How hard is 1–2 RIR</Link>
        </SectionIntro>
        <div className="tempo-grid reveal">
          <TempoCard mark="3s" title="Lower">
            Yield to the load all the way back to the stretch. Never let the weight free-fall.
          </TempoCard>
          <TempoCard mark="1s" title="Hold">
            Dead-stop at the deepest stretch (bottom of a press, full hinge on an RDL) before reversing.
          </TempoCard>
          <TempoCard mark="X" title="Drive">
            Drive back up with maximum intent, keeping strict form.
          </TempoCard>
        </div>
      </section>

      <Standards />
      <RevealOnMount />
    </>
  );
}
