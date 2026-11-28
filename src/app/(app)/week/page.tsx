import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';

export const metadata: Metadata = { title: 'Week — ÉCORCHÉ', robots: { index: false } };

export default function WeekPage() {
  return (
    <section className="section app-page">
      <PageHeader eyebrow="Your Week" title={<>This <span className="accent">Week</span></>} />
    </section>
  );
}
