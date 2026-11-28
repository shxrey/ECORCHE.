import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';

export const metadata: Metadata = { title: 'Program — ÉCORCHÉ' };

export default function ProgramPage() {
  return (
    <section className="section app-page">
      <PageHeader eyebrow="Program" title={<>The <span className="accent">6-Day</span> Split</>} />
    </section>
  );
}
