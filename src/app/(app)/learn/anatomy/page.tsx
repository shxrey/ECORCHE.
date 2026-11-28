import type { Metadata } from 'next';
import { LearnPage } from '@/components/learn/LearnPage';
import { Anatomy } from '@/components/sections/Anatomy';
import { learnTopic } from '@/content/learn';

const topic = learnTopic('anatomy');

export const metadata: Metadata = {
  title: `${topic.title} — Learn — ÉCORCHÉ`,
  description: topic.summary,
  alternates: { canonical: '/learn/anatomy' },
  openGraph: { title: `${topic.heading} — ÉCORCHÉ`, description: topic.summary, url: '/learn/anatomy' },
};

export default function LearnAnatomyPage() {
  return (
    <LearnPage slug="anatomy">
      <Anatomy />
    </LearnPage>
  );
}
