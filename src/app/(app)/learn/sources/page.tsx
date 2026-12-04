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
      {/* Outside <Sources />, which matches the original page's HTML (npm run verify:legacy). */}
      <aside className="learn-credits" aria-label="Credits">
        <h2 className="learn-credits-title">Credits</h2>
        <p>
          The muscle figure on Week and on Program&apos;s exercise cards is adapted from{' '}
          <a href="https://github.com/HichamELBSI/react-native-body-highlighter" target="_blank" rel="noreferrer">
            react-native-body-highlighter
          </a>{' '}
          by ELABBASSI Hicham, used under the MIT License. We took its outlines only, then split and restyled them for
          ÉCORCHÉ.
        </p>
      </aside>
    </LearnPage>
  );
}
