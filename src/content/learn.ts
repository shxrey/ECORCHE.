/**
 * The Learn pages: the long page's research sections, one topic per page,
 * in the long page's reading order. Each page ends with "Next: …" to the
 * one after it; the last leads on to Program.
 */
export interface LearnTopic {
  slug: 'tempo' | 'intensity' | 'volume' | 'anatomy' | 'sources';
  /** The card and tab title. */
  title: string;
  /** The page's heading for search engines and screen readers (the section shows its own big title). */
  heading: string;
  /** One line for the Learn index card and the page's description. */
  summary: string;
}

export const LEARN_TOPICS: LearnTopic[] = [
  {
    slug: 'tempo',
    title: 'Tempo',
    heading: 'Tempo: the 3-1-X execution protocol',
    summary: 'Why every rep is 3 seconds down, a 1-second hold in the stretch and an explosive drive back up.',
  },
  {
    slug: 'intensity',
    title: 'Intensity',
    heading: 'Intensity: Reps in Reserve (RIR)',
    summary: 'How hard each set should be, and why most sets stop one or two reps short of failure.',
  },
  {
    slug: 'volume',
    title: 'Volume',
    heading: 'Volume: weekly sets per muscle',
    summary: 'Hard sets per muscle each week, counted from the program, against the 10–20 set growth zone.',
  },
  {
    slug: 'anatomy',
    title: 'Anatomy',
    heading: 'Anatomy: the engagement map for Push, Pull and Legs',
    summary: 'Where each day’s sets land, muscle by muscle, and why the exercises were picked around it.',
  },
  {
    slug: 'sources',
    title: 'Sources',
    heading: 'Research sources behind the program',
    summary: 'The studies behind the exercise choices, the tempo, the effort targets and the volume.',
  },
];

export const learnTopic = (slug: LearnTopic['slug']): LearnTopic => LEARN_TOPICS.find((t) => t.slug === slug)!;

/** The page after `slug`: the next topic, or Program after the last. */
export function nextAfter(slug: LearnTopic['slug']): { href: string; title: string; summary: string } {
  const i = LEARN_TOPICS.findIndex((t) => t.slug === slug);
  const next = LEARN_TOPICS[i + 1];
  if (next) return { href: `/learn/${next.slug}`, title: next.title, summary: next.summary };
  return { href: '/program', title: 'The program', summary: 'Every exercise with its sets, reps and effort target, and the rules that string the sessions together.' };
}
