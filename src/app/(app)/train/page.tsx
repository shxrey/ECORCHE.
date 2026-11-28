import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';

export const metadata: Metadata = { title: 'Train — ÉCORCHÉ', robots: { index: false } };

export default function TrainPage() {
  return (
    <section className="section app-page">
      <PageHeader eyebrow="Train" title={<>Today&apos;s <span className="accent">Session</span></>} />
    </section>
  );
}
