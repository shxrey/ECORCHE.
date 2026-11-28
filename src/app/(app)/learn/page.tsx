import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';

export const metadata: Metadata = { title: 'Learn — ÉCORCHÉ' };

export default function LearnPage() {
  return (
    <section className="section app-page">
      <PageHeader eyebrow="Learn" title={<>The <span className="accent">Science</span></>} />
    </section>
  );
}
