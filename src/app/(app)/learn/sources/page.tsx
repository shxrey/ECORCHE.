import type { Metadata } from 'next';
import { LearnPage } from '@/components/learn/LearnPage';
import { Sources } from '@/components/sections/Sources';
import { learnTopic } from '@/content/learn';

const topic = learnTopic('sources');

export const metadata: Metadata = {
  title: `${topic.title} — Learn — ÉCORCHÉ`,
  description: topic.summary,
  alternates: { canonical: '/learn/sources' },
  openGraph: { title: `${topic.heading} — ÉCORCHÉ`, description: topic.summary, url: '/learn/sources' },
};

export default function LearnSourcesPage() {
  return (
    <LearnPage slug="sources">
      <Sources />
    </LearnPage>
  );
}
