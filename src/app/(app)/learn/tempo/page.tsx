import type { Metadata } from 'next';
import { LearnPage } from '@/components/learn/LearnPage';
import { Protocol } from '@/components/sections/Protocol';
import { learnTopic } from '@/content/learn';

const topic = learnTopic('tempo');

export const metadata: Metadata = {
  title: `${topic.title} — Learn — ÉCORCHÉ`,
  description: topic.summary,
  alternates: { canonical: '/learn/tempo' },
  openGraph: { title: `${topic.heading} — ÉCORCHÉ`, description: topic.summary, url: '/learn/tempo' },
};

export default function LearnTempoPage() {
  return (
    <LearnPage slug="tempo">
      <Protocol />
    </LearnPage>
  );
}
