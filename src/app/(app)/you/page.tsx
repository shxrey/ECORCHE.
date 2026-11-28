import type { Metadata } from 'next';
import { PageHeader } from '@/components/app/PageHeader';

export const metadata: Metadata = { title: 'You — ÉCORCHÉ', robots: { index: false } };

export default function YouPage() {
  return (
    <section className="section app-page">
      <PageHeader eyebrow="You" title={<>Settings &amp; <span className="accent">Account</span></>} />
    </section>
  );
}
