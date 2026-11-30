import type { Metadata } from 'next';
import { LearnPage } from '@/components/learn/LearnPage';
import { Gauge } from '@/components/sections/Gauge';
import { learnTopic } from '@/content/learn';

const topic = learnTopic('intensity');

export const metadata: Metadata = {
  title: `${topic.title} — Learn — ÉCORCHÉ`,
  description: topic.summary,
  alternates: { canonical: '/learn/intensity' },
  openGraph: { title: `${topic.heading} — ÉCORCHÉ`, description: topic.summary, url: '/learn/intensity' },
};

export default function LearnIntensityPage() {
  return (
    <LearnPage slug="intensity">
      <Gauge />
    </LearnPage>
  );
}
