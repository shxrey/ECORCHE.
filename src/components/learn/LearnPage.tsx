import Link from 'next/link';
import type { ReactNode } from 'react';
import { RevealOnMount } from '@/components/shell/RevealOnMount';
import { learnTopic, nextAfter, type LearnTopic } from '@/content/learn';

/**
 * One Learn page: a way back to the index, the long page's section for the
 * topic (the same component, so the words live in one place), and "Next: …"
 * to keep reading in order.
 */
export function LearnPage({ slug, children }: { slug: LearnTopic['slug']; children: ReactNode }) {
  const topic = learnTopic(slug);
  const next = nextAfter(slug);
  return (
    <div className="learn-page">
      <h1 className="visually-hidden">{topic.heading}</h1>
      <p className="learn-crumb">
        <Link href="/learn">← Learn</Link>
      </p>
      {children}
      <nav className="learn-next" aria-label="Keep reading">
        <Link href={next.href} className="learn-next-card">
          <span className="learn-next-label">Next</span>
          <span className="learn-next-title">{next.title}</span>
          <span className="learn-next-text">{next.summary}</span>
          <span className="learn-next-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      </nav>
      <RevealOnMount />
    </div>
  );
}
