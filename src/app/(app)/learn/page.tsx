import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/app/PageHeader';
import { LEARN_TOPICS } from '@/content/learn';

const description =
  'The research behind the ÉCORCHÉ hypertrophy program, one topic at a time: tempo, intensity (RIR), weekly volume, anatomy and sources.';

export const metadata: Metadata = {
  title: 'Learn — ÉCORCHÉ',
  description,
  alternates: { canonical: '/learn' },
  openGraph: { title: 'Learn: the science behind ÉCORCHÉ', description, url: '/learn' },
};

/**
 * Learn: a card per topic, in the long page's reading order. The short
 * "how to train" rules are on Program; these pages hold the reasoning.
 */
export default function LearnIndexPage() {
  return (
    <div className="section app-page">
      <PageHeader eyebrow="Learn" title={<>The <span className="accent">Science</span></>}>
        The reasoning behind the program, one topic at a time. Read them in order, or jump to what you need. The short rules for training are on{' '}
        <Link href="/program">Program</Link>.
      </PageHeader>
      <ol className="learn-grid">
        {LEARN_TOPICS.map((topic, i) => (
          <li key={topic.slug}>
            <Link href={`/learn/${topic.slug}`} className="learn-card">
              <span className="learn-card-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="learn-card-title">{topic.title}</span>
              <span className="learn-card-text">{topic.summary}</span>
              <span className="learn-card-go">Read →</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
