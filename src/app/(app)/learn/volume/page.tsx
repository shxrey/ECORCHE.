import type { Metadata } from 'next';
import { LearnPage } from '@/components/learn/LearnPage';
import { Volume } from '@/components/sections/Volume';
import { learnTopic } from '@/content/learn';

const topic = learnTopic('volume');

export const metadata: Metadata = {
  title: `${topic.title} — Learn — ÉCORCHÉ`,
  description: topic.summary,
  alternates: { canonical: '/learn/volume' },
  openGraph: { title: `${topic.heading} — ÉCORCHÉ`, description: topic.summary, url: '/learn/volume' },
};

export default function LearnVolumePage() {
  return (
    <LearnPage slug="volume">
      <Volume onLearn />
    </LearnPage>
  );
}
